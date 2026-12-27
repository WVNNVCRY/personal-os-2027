import 'fake-indexeddb/auto';
import { ready } from './fixtures/pre-start.js';
import { test, afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  add,
  balances,
  empty,
  minor,
  revise,
  validate,
} from '../src/finance/core.js';
import {
  saveAccount,
  archiveAccount,
  reconcile,
  reconciliationStatus,
  deleteAccount,
  journalEntry,
  transferQuote,
} from '../src/finance/accounts.js';
import {
  deleteOperation,
  operationPreview,
} from '../src/finance/operations.js';
import { emptyFilters, queryJournal } from '../src/finance/journal.js';
import { db, mutate, snapshot } from '../src/finance/store.js';

const date = '2026-01-02';
function create(state, balance, currency = 'RUB') {
  return saveAccount(state, {
    name: 'Счёт',
    type: 'Наличные',
    currency,
    balance,
    date: '2026-01-01',
  });
}
beforeEach(ready);
afterEach(async () => {
  await db.delete();
});

test('R14 F-01: USD movements, reconciliation and a single neutral transfer survive reread', async () => {
  const base = empty();
  base.rates.USD = '100';
  let s = create(create(base, '100', 'USD'), '0', 'USD');
  const [a, b] = s.accounts.map((item) => item.id);
  for (const [type, amount] of [
    ['income', 5000],
    ['expense', 3000],
    ['refund', 500],
  ])
    s = add(s, { type, account: a, date, amount });
  s = reconcile(s, a, date, '123', 'Списание', true);
  s = add(s, {
    type: 'transfer',
    account: a,
    to: b,
    date,
    amount: 2000,
    received: 2000,
  });
  s = await mutate(() => s);
  const saved = await snapshot();
  assert.deepEqual(saved, s);
  const totals = balances(saved);
  assert.deepEqual(totals.accounts, { [a]: 10300, [b]: 2000 });
  assert.deepEqual(
    [totals.income, totals.expense, totals.cashflow, totals.adjustments],
    [500000, 250000, 250000, -20000],
  );
  const rows = queryJournal(saved, {
    ...emptyFilters(),
    account: b,
    type: 'transfer',
  });
  assert.equal(rows.length, 1);
  assert.equal(journalEntry(saved, rows[0], b).amount, 2000);
  assert.equal(journalEntry(saved, rows[0], a).amount, -2000);
  assert.equal(
    reconcile(saved, a, date, '101', 'Разница', true).operations.at(-1).amount,
    200,
  );
});

test('R14 F-09: failed edits roll back both legs even when later income covers a deficit', async () => {
  let s = create(create(empty(), '10'), '0');
  const [a, b] = s.accounts.map((item) => item.id);
  s = add(s, {
    type: 'transfer',
    account: a,
    to: b,
    date,
    amount: 800,
    received: 800,
  });
  const transfer = s.operations.at(-1);
  s = add(s, { type: 'expense', account: b, date, amount: 800 });
  s = add(s, { type: 'income', account: b, date, amount: 1000 });
  s = add(s, { type: 'income', account: a, date, amount: 1000 });
  await mutate(() => s);
  for (const command of [
    (state) => deleteOperation(state, s.operations[0].id),
    (state) => deleteOperation(state, transfer.id),
    (state) => revise(state, transfer.id, { date: '2025-12-31' }),
    (state) => revise(state, transfer.id, { amount: 799, received: 799 }),
    (state) => revise(state, transfer.id, { received: 801 }),
    (state) => revise(state, transfer.id, { to: a }),
  ]) {
    await assert.rejects(mutate(command));
    assert.deepEqual(await snapshot(), s);
  }
  const next = await mutate((state) =>
    revise(state, transfer.id, { amount: 900, received: 900 }),
  );
  assert.deepEqual(balances(next).accounts, { [a]: 1100, [b]: 1100 });
  const archived = archiveAccount(next, b);
  assert.throws(() => add(archived, { ...transfer, id: 'another' }), /архив/);
  assert.deepEqual(balances(archived), balances(next));
  assert.equal(queryJournal(archived, emptyFilters(), b).length, 4);
});

test('R14 F-09: chronological replay rejects ambiguous positions and transient overflow', () => {
  const s = create(empty(), '90071992547409.91');
  const account = s.accounts[0].id;
  const expense = add(s, { type: 'expense', account, amount: 1, date });
  const full = add(expense, {
    type: 'income',
    account,
    amount: 1,
    date,
    order: 0,
  });
  const [opening, outgoing, incoming] = full.operations;
  assert.ok(incoming.order > outgoing.order);
  assert.equal(
    balances({ ...full, operations: [opening, incoming, outgoing] }).accounts[
      account
    ],
    Number.MAX_SAFE_INTEGER,
  );
  for (const order of [
    undefined,
    1.5,
    Number.MAX_SAFE_INTEGER + 1,
    outgoing.order,
  ])
    assert.throws(
      () =>
        validate({
          ...full,
          operations: [opening, outgoing, { ...incoming, order }],
        }),
      /порядок/,
    );
  assert.throws(
    () =>
      validate({
        ...full,
        operations: [
          opening,
          outgoing,
          { ...incoming, order: outgoing.order - 1 },
        ],
      }),
    /размер суммы/,
  );
  assert.equal(minor('-90071992547409,91'), -Number.MAX_SAFE_INTEGER);
  assert.throws(() => minor('90071992547409.92'));
  assert.throws(
    () => reconcile(s, account, date, '-0.01', 'Проверка', true),
    /размер суммы/,
  );
});

test('R14 F3: reconciliation is a dependency and survives description edits at a different rate', () => {
  const base = empty();
  base.rates.USD = '90';
  let s = create(base, '0', 'USD');
  const a = s.accounts[0].id;
  s = reconcile(s, a, date, '0', '');
  assert.throws(() => deleteAccount(s, a), /история/);
  s = add(s, { type: 'income', account: a, amount: 500, date });
  const income = s.operations.at(-1);
  s = add(s, { type: 'expense', account: a, amount: 100, date });
  s = reconcile(s, a, date, '4', '');
  s.rates.USD = '110';
  const edited = revise(s, income.id, { title: 'Описание' });
  assert.deepEqual(edited.operations[1], { ...income, title: 'Описание' });
  assert.equal(
    reconciliationStatus(edited, s.reconciliations.at(-1)),
    'Сверено',
  );
  assert.equal(
    reconciliationStatus(
      revise(s, income.id, { amount: 501 }),
      s.reconciliations.at(-1),
    ),
    'Требует повторной сверки',
  );
});

test('R14 F7.5: actual credit overrides quote and can be revised independently', () => {
  const base = empty();
  Object.assign(base.rates, { USD: '100', EUR: '110' });
  let s = create(create(base, '11', 'USD'), '0', 'EUR');
  const [account, to] = s.accounts.map((a) => a.id);
  assert.equal(transferQuote(s, account, to, 1100), 1000);
  s = add(s, {
    type: 'transfer',
    account,
    to,
    date,
    amount: 1100,
    received: 990,
  });
  const transfer = s.operations.at(-1);
  s.rates.USD = '120';
  s = revise(s, transfer.id, { received: 989 });
  assert.equal(s.operations.at(-1).rub, 110000);
  assert.deepEqual(balances(s).accounts, { [account]: 0, [to]: 989 });
  assert.equal(balances(s).cashflow, 0);
  assert.deepEqual(balances(deleteOperation(s, transfer.id)).accounts, {
    [account]: 1100,
    [to]: 0,
  });
});

test('R14 F2: unavailable historical valuation keeps the native movement and an unknown preview', () => {
  const state = create(empty(), '10');
  const account = state.accounts[0].id;
  const next = add(state, { type: 'expense', account, date, amount: 50 });
  const old = next.operations.at(-1);
  const legacy = validate({
    ...next,
    operations: [
      state.operations[0],
      { ...old, rub: null, legacyValuation: true },
    ],
  });
  const result = balances(legacy);
  assert.equal(result.accounts[account], 950);
  assert.equal(result.income, 0);
  assert.equal(result.unvalued, 1);
  assert.equal(operationPreview(state, legacy).expense, null);
});

test('R14 F7.9: turning off overdraft checks the entire ledger, including a recovered day', () => {
  let state = create(empty(), '10');
  const account = state.accounts[0].id;
  state = add(state, { account, type: 'expense', amount: 800, date });
  const expense = state.operations.at(-1);
  state = add(state, {
    account,
    type: 'income',
    amount: 1000,
    date: '2026-01-03',
  });
  assert.throws(
    () => deleteOperation(state, state.operations[0].id),
    /Недостаточно/,
  );
  assert.throws(
    () => revise(state, expense.id, { date: '2025-12-31' }),
    /Недостаточно/,
  );
  const fields = { ...state.accounts[0], allowNegative: 'on' };
  const allowed = saveAccount(state, fields, account);
  const changed = revise(allowed, expense.id, { date: '2025-12-31' });
  assert.equal(balances(changed).accounts[account], 1200);
  assert.throws(
    () => saveAccount(changed, { ...fields, allowNegative: '' }, account),
    /Недостаточно/,
  );
  const fixed = revise(changed, expense.id, { date, order: 0 });
  assert.equal(fixed.operations[1].order, expense.order);
  assert.equal(
    balances(saveAccount(fixed, { ...fields, allowNegative: '' }, account))
      .accounts[account],
    1200,
  );
});
