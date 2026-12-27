import 'fake-indexeddb/auto';
import { inspectFinance, initialize, ready } from './fixtures/pre-start.js';
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import Dexie from 'dexie';
import { db, snapshot, mutate } from '../src/finance/store.js';
import {
  empty,
  balances,
  upgradeFinance,
  valueHistorical,
  revise,
  validate,
  add,
  valuationAmount,
} from '../src/finance/core.js';
import { setManualQuotes } from '../src/finance/rates.js';
const legacy = () => ({
  version: 2,
  rates: { USD: '1', EUR: '1.25', RUB: '0.01' },
  accounts: [
    { id: 'a', currency: 'USD' },
    { id: 'r', currency: 'RUB' },
  ],
  debts: [{ id: 'd', type: 'card', currency: 'EUR' }],
  categories: [],
  pending: [],
  operations: [
    {
      id: 'opening',
      type: 'opening',
      account: 'a',
      amount: 10000,
      usd: 10000,
      date: '2026-01-01',
      order: 1,
    },
    {
      id: 'debt',
      type: 'debtOpening',
      debt: 'd',
      amount: 10000,
      usd: 12500,
      date: '2026-01-01',
      order: 2,
    },
    {
      id: 'pay',
      type: 'repayment',
      account: 'a',
      debt: 'd',
      amount: 1000,
      principal: 1000,
      interest: 0,
      fees: 0,
      cash: 1250,
      cashUsd: 1250,
      usd: 1250,
      date: '2026-01-02',
      order: 3,
    },
  ],
});
afterEach(async () => {
  if (db.isOpen()) db.close();
  await Dexie.delete(db.name);
});
test('schema upgrade closes clients, persists RUB atomically and old-format writers reject the new state', async () => {
  const old = new Dexie(db.name);
  old.version(1).stores({ state: 'id' });
  await old.open();
  await old.table('state').put({ id: 'main', data: legacy() });
  let closed = false;
  old.on('versionchange', () => {
    closed = true;
    old.close();
  });
  await db.open();
  assert.equal(closed, true);
  const s = await initialize({});
  assert.equal(s.version, 3);
  assert.equal(s.baseCurrency, 'RUB');
  assert.equal(balances(s).accounts.a, 8750);
  assert.equal(s.operations.find((o) => o.id === 'pay').cashRub, null);
  assert.equal(s.operations.find((o) => o.id === 'pay').cashUsd, 1250);
  await old.open();
  await assert.rejects(
    old.transaction('rw', old.table('state'), async () => {
      const row = await old.table('state').get('main');
      // The deployed old writer validates USD base/version 2 before put().
      if (row.data.rates.USD !== '1' || row.data.version !== 2)
        throw Error('Неверная версия старого клиента');
      await old.table('state').put({ ...row, data: legacy() });
    }),
  );
  old.close();
  const before = await inspectFinance();
  await initialize({});
  assert.deepEqual(await inspectFinance(), before);
  await ready();
  await mutate((s) => valueHistorical(s, 'pay', '120', '96'));
  const valued = await snapshot();
  assert.equal(valued.operations.find((o) => o.id === 'pay').rub, 120000);
  assert.equal(valued.operations.find((o) => o.id === 'pay').cashRub, 120000);
  assert.equal(balances(valued).cashflow, -120000);
});
test('failed schema migration rolls back the database and preserves the original state', async () => {
  const old = new Dexie(db.name);
  old.version(1).stores({ state: 'id' });
  await old.open();
  const original = legacy();
  original.operations[0].amount = -1;
  await old.table('state').put({ id: 'main', data: original });
  old.close();
  await assert.rejects(db.open());
  const reader = new Dexie(db.name);
  await reader.open();
  assert.equal(reader.verno, 1);
  assert.deepEqual((await reader.table('state').get('main')).data, original);
  reader.close();
});
test('historical repayment valuation handles same currency, RUB cash and retains immutable legacy fields', () => {
  let source = legacy();
  source.debts[0].currency = 'USD';
  let s = upgradeFinance(source);
  s = valueHistorical(s, 'pay', '95');
  assert.equal(s.operations[2].rub, 95000);
  assert.equal(s.operations[2].cashRub, 118750);
  assert.equal(s.operations[2].cashUsd, 1250);
  source = legacy();
  source.operations[2].account = 'r';
  source.accounts[1].allowNegative = true;
  source.operations[2].cash = 125000;
  s = upgradeFinance(source);
  assert.equal(s.operations[2].cashRub, 125000);
  s = valueHistorical(s, 'pay', '120');
  assert.equal(s.operations[2].rub, 120000);
  assert.equal(s.operations[2].cashRub, 125000);
  const quoted = setManualQuotes(s, { USD: '100', EUR: '125' });
  const revised = revise(quoted, 'pay', { title: 'Сохранить курс' });
  assert.equal(revised.operations[2].rub, 120000);
  assert.equal(revised.operations[2].rateToRub, '120');
  assert.equal(revised.operations[2].cashRub, 125000);
});
test('initial accrued components are included in valuation but never create new expense; aggregate money overflow is rejected', () => {
  let s = empty();
  s.debts = [{ id: 'd', currency: 'RUB', type: 'card' }];
  s = add(s, {
    type: 'debtOpening',
    debt: 'd',
    amount: 100000,
    openingInterest: 2000,
    openingFees: 500,
    date: '2026-01-01',
  });
  assert.equal(valuationAmount(s.operations[0]), 102500);
  assert.equal(s.operations[0].rub, 102500);
  assert.equal(balances(s).expense, 0);
  s = revise(s, s.operations[0].id, { openingFees: 600 });
  assert.equal(s.operations[0].rub, 102600);
  assert.throws(() =>
    add(empty(), {
      type: 'debtOpening',
      amount: Number.MAX_SAFE_INTEGER,
      openingInterest: 1,
    }),
  );
  let large = empty();
  large.accounts = [
    { id: 'a', currency: 'RUB' },
    { id: 'b', currency: 'RUB' },
  ];
  large = add(large, {
    type: 'income',
    account: 'a',
    amount: Number.MAX_SAFE_INTEGER,
    date: '2026-01-01',
  });
  assert.throws(() =>
    add(large, { type: 'income', account: 'b', amount: 1, date: '2026-01-01' }),
  );
});
test('new same-currency transfers conserve money and repayments cannot have zero or mismatched amounts', () => {
  let s = empty();
  s.accounts = [
    { id: 'a', currency: 'RUB' },
    { id: 'b', currency: 'RUB' },
  ];
  s.debts = [{ id: 'd', currency: 'RUB' }];
  s = add(s, {
    type: 'debtOpening',
    debt: 'd',
    amount: 10000,
    date: '2026-01-01',
  });
  assert.throws(() =>
    add(s, {
      type: 'transfer',
      account: 'a',
      to: 'b',
      amount: 0,
      received: 1,
      date: '2026-01-02',
    }),
  );
  assert.throws(() =>
    add(s, {
      type: 'transfer',
      account: 'a',
      to: 'b',
      amount: 100,
      received: 101,
      date: '2026-01-02',
    }),
  );
  assert.throws(() =>
    add(s, {
      type: 'repayment',
      account: 'a',
      debt: 'd',
      amount: 0,
      principal: 0,
      interest: 0,
      fees: 0,
      cash: 1,
      date: '2026-01-02',
    }),
  );
  assert.throws(() =>
    add(s, {
      type: 'repayment',
      account: 'a',
      debt: 'd',
      amount: 100,
      principal: 100,
      interest: 0,
      fees: 0,
      cash: 1,
      date: '2026-01-02',
    }),
  );
  s = add(s, {
    type: 'repayment',
    account: 'a',
    debt: 'd',
    amount: 100,
    principal: 100,
    interest: 0,
    fees: 0,
    cash: 100,
    date: '2026-01-02',
  });
  assert.throws(() => revise(s, s.operations.at(-1).id, { cash: 99 }));
  validate(s);
});
