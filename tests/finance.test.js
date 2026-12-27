import { test } from 'node:test';
import { ready } from './fixtures/pre-start.js';
import assert from 'node:assert/strict';
import {
  empty,
  add,
  balances,
  minor,
  validate,
  rub,
  migrate,
} from '../src/finance/core.js';
function fixture() {
  const s = empty();
  s.accounts = [
    { id: 'a', currency: 'RUB' },
    { id: 'b', currency: 'RUB' },
  ];
  s.debts = [{ id: 'd', currency: 'RUB' }];
  return s;
}
const op = (s, o) => add(s, { date: '2026-12-01', ...o });
test('decimal parsing and FX rounding', () => {
  assert.equal(minor('0.29'), 29);
  assert.equal(minor('-1.01'), -101);
  assert.throws(() => minor('1.001'));
  assert.equal(rub(101, 'EUR', { rates: { EUR: '1.5' } }), 152);
});
test('repayment is cashflow, interest recognized once', () => {
  let s = fixture();
  s = op(s, { type: 'opening', account: 'a', amount: 100000 });
  s = op(s, { type: 'debtOpening', debt: 'd', amount: 50000 });
  s = op(s, { type: 'interest', debt: 'd', amount: 1000 });
  s = op(s, {
    type: 'repayment',
    account: 'a',
    debt: 'd',
    amount: 11000,
    principal: 10000,
    interest: 1000,
    fees: 0,
    cash: 11000,
    cashRub: 11000,
  });
  const b = balances(s);
  assert.equal(b.expense, 1000);
  assert.equal(b.cashflow, -11000);
  assert.equal(b.debts.d.principal, 40000);
  assert.equal(b.debts.d.interest, 0);
  assert.equal(b.accounts.a, 89000);
});
test('transfers neutral; purchase and refund recognized without cash', () => {
  let s = fixture();
  s = op(s, { type: 'opening', account: 'a', amount: 10000 });
  s = op(s, {
    type: 'transfer',
    account: 'a',
    to: 'b',
    amount: 3000,
    received: 3000,
  });
  s = op(s, { type: 'purchase', debt: 'd', amount: 2000 });
  s = op(s, { type: 'creditRefund', debt: 'd', amount: 500 });
  const b = balances(s);
  assert.equal(b.cashflow, 0);
  assert.equal(b.expense, 1500);
  assert.equal(b.accounts.a + b.accounts.b, 10000);
  assert.equal(b.debts.d.principal, 1500);
});
test('deletion recalculates and rejects orphan repayment', () => {
  let s = fixture();
  s = op(s, { type: 'debtOpening', debt: 'd', amount: 1000 });
  s = op(s, {
    type: 'repayment',
    account: 'a',
    debt: 'd',
    amount: 1000,
    principal: 1000,
    interest: 0,
    fees: 0,
    cash: 1000,
    cashRub: 1000,
  });
  assert.throws(() => validate({ ...s, operations: s.operations.slice(1) }));
  assert.equal(
    balances({ ...s, operations: s.operations.slice(0, 1) }).debts.d.principal,
    1000,
  );
});
test('legacy records quarantined without invented balance', () => {
  const s = migrate({
    transactions: [{ amount: 50 }],
    debts: [{ balance: 100 }],
  });
  assert.equal(s.pending.length, 2);
  assert.equal(s.operations.length, 0);
  assert.equal(balances(s).expense, 0);
});
test('transaction rollback and concurrent writes in IndexedDB', async () => {
  await import('fake-indexeddb/auto');
  const { db, mutate, snapshot } = await import('../src/finance/store.js');
  await db.delete();
  await db.open();
  await ready();
  await Promise.all([
    mutate((s) => {
      s.categories.push({ id: '1', name: 'A' });
      return s;
    }),
    mutate((s) => {
      s.categories.push({ id: '2', name: 'B' });
      return s;
    }),
  ]);
  assert.equal((await snapshot()).categories.length, 2);
  await assert.rejects(
    mutate((s) => {
      s.operations.push({ id: 'bad', amount: -1 });
      return s;
    }),
  );
  assert.equal((await snapshot()).operations.length, 0);
  await db.delete();
});

test('cash refunds offset expenses; cross-currency transfer preserves income and cashflow', () => {
  let s = fixture();
  s.accounts[1].currency = 'EUR';
  s.rates.EUR = '1.25';
  s = op(s, { type: 'opening', account: 'a', amount: 10000 });
  s = op(s, { type: 'expense', account: 'a', amount: 2000 });
  s = op(s, { type: 'refund', account: 'a', amount: 500 });
  s = op(s, {
    type: 'transfer',
    account: 'a',
    to: 'b',
    amount: 2500,
    received: 2000,
  });
  const b = balances(s);
  assert.equal(b.expense, 1500);
  assert.equal(b.cashflow, -1500);
  assert.equal(b.income, 0);
  assert.equal(b.accounts.a, 6000);
  assert.equal(b.accounts.b, 2000);
});

test('invalid references, transfer destinations and repayments are rejected', () => {
  const s = fixture();
  for (const o of [
    { type: 'income', account: 'missing', amount: 1 },
    { type: 'interest', debt: 'missing', amount: 1 },
    { type: 'transfer', account: 'a', to: 'a', amount: 1, received: 1 },
    { type: 'transfer', account: 'a', to: 'b', amount: 1, received: 0 },
    {
      type: 'repayment',
      account: 'a',
      debt: 'd',
      amount: 100,
      principal: 99,
      interest: 0,
      fees: 0,
      cash: 100,
      cashRub: 100,
    },
    { type: 'unknown', amount: 1 },
  ])
    assert.throws(() => op(s, o));
});

test('annual/monthly fixed and percentage minimums cap at outstanding balance', async () => {
  const { minimum } = await import('../src/finance/core.js');
  const b = { principal: 10000, interest: 500, fees: 0 };
  assert.equal(minimum({ minimumMode: 'fixed', minimum: '200' }, b), 10500);
  assert.equal(minimum({ minimumMode: 'percent', minimum: '5' }, b), 525);
  assert.equal(minimum({ minimumMode: 'fixed', minimum: '20.50' }, b), 2050);
});

test('invalid imports and chronological overpayment are rejected', () => {
  const s = fixture();
  assert.throws(() => validate({ ...s, version: 1 }));
  assert.throws(() => validate({ ...s, operations: null }));
  assert.throws(() => validate({ ...s, rates: { RUB: '2' } }));
  assert.throws(() =>
    validate({ ...s, categories: [{ id: 'a' }, { id: 'a' }] }),
  );
  assert.throws(() => rub(1, 'XYZ', s));
  assert.throws(() => minor('9007199254740991'));
  let x = op(s, {
    type: 'debtOpening',
    debt: 'd',
    amount: 1000,
    date: '2026-12-02',
  });
  assert.throws(() =>
    op(x, { type: 'creditRefund', debt: 'd', amount: 100, date: '2026-12-01' }),
  );
});
