import { test } from 'node:test';
import assert from 'node:assert/strict';
import { empty, add, balances, revise, validate } from '../src/finance/core.js';
import {
  saveAccount,
  archiveAccount,
  deleteAccount,
  reorderAccounts,
  reconcile,
  reconciliationStatus,
  balanceAt,
  replaceAdjustment,
  today,
  transferQuote,
  accountMovement,
  recentAccountOperations,
  accountActions,
} from '../src/finance/accounts.js';
const fields = {
  name: '  Карта  ',
  currency: 'USD',
  type: 'Дебетовая карта',
  balance: '100,00',
  date: '2026-01-01',
  color: '#0891b2',
  icon: '🏦',
};
const create = (s = empty(), f = {}) => saveAccount(s, { ...fields, ...f });
const op = (s, o) => add(s, { date: '2026-01-02', ...o });
test('account creation, metadata editing, currency lock and unused deletion', () => {
  let s = create(),
    a = s.accounts[0];
  assert.equal(a.name, 'Карта');
  assert.equal(a.allowNegative, false);
  assert.equal(balances(s).income, 0);
  s = saveAccount(s, { ...fields, name: 'Новая', note: 'Тест' }, a.id);
  assert.equal(s.accounts[0].id, a.id);
  assert.equal(balances(s).accounts[a.id], 10000);
  assert.throws(
    () => saveAccount(s, { ...fields, currency: 'EUR' }, a.id),
    /Валюта/,
  );
  assert.throws(() => deleteAccount(s, a.id), /история/);
  assert.throws(() => create(s, { name: ' ' }));
  assert.throws(() => create(s, { type: 'credit' }));
  assert.throws(() => create(s, { currency: 'XYZ' }));
  assert.throws(() => saveAccount(s, fields, 'missing'));
  s = create(empty(), { balance: '0' });
  a = s.accounts[0];
  s.rates.EUR = '1.1';
  s = saveAccount(s, { ...fields, currency: 'EUR' }, a.id);
  assert.equal(s.accounts[0].currency, 'EUR');
  assert.equal(deleteAccount(s, a.id).accounts.length, 0);
});
test('account overdraft validation replays backdated edits and deletion; legacy unaffected', () => {
  let s = create();
  const a = s.accounts[0].id;
  s = op(s, { type: 'expense', account: a, amount: 9000 });
  assert.throws(
    () => op(s, { type: 'expense', account: a, amount: 2000 }),
    /Недостаточно/,
  );
  assert.throws(
    () => revise(s, s.operations[0].id, { amount: 5000 }),
    /Недостаточно/,
  );
  assert.throws(
    () => validate({ ...s, operations: s.operations.slice(1) }),
    /Недостаточно/,
  );
  assert.throws(
    () => op(s, { type: 'expense', account: a, amount: 1, date: '2025-12-01' }),
    /Недостаточно/,
  );
  s = saveAccount(s, { ...fields, allowNegative: 'on' }, a);
  s = op(s, { type: 'expense', account: a, amount: 2000 });
  assert.equal(balances(s).accounts[a], -1000);
  s.accounts[0].allowNegative = undefined;
  validate(s);
});
test('account history replay preserves transfer and repayment invariants', () => {
  let s = create(empty(), { balance: '10000' });
  const a = s.accounts[0].id;
  s = create(s, { name: 'Второй', balance: '0' });
  const b = s.accounts[1].id;
  s = op(s, { type: 'expense', account: a, amount: 150000 });
  const expense = s.operations.at(-1).id;
  s = op(s, { type: 'income', account: a, amount: 300000 });
  s = op(s, {
    type: 'transfer',
    account: a,
    to: b,
    amount: 200000,
    received: 200000,
  });
  assert.equal(balances(s).accounts[a], 950000);
  assert.equal(balances(s).cashflow, 150000);
  s = revise(s, expense, { amount: 200000 });
  assert.equal(balances(s).accounts[a], 900000);
  s = validate({
    ...s,
    operations: s.operations.filter((o) => o.id !== expense),
  });
  assert.equal(balances(s).accounts[a], 1100000);
  s = archiveAccount(s, b);
  assert.equal(s.accounts[1].archived, true);
  assert.equal(balances(s).accounts[b], 200000);
  s = archiveAccount(s, b);
  assert.equal(s.accounts[1].archived, false);
  s = reorderAccounts(s, b, a);
  assert.equal(s.accounts[0].id, b);
  assert.throws(() => reorderAccounts(s, 'missing', b));
});
test('reconciliation end-of-day, neutral corrections, invalidation and replacement', () => {
  let s = create();
  const a = s.accounts[0].id;
  assert.equal(balanceAt(s, a, '2025-01-01'), 0);
  assert.throws(
    () => reconcile(s, a, '2026-01-02', '98', '', false),
    /не совпадают/,
  );
  assert.throws(() => reconcile(s, a, '2026-01-02', '98', '', true), /причину/);
  assert.throws(() => reconcile(s, a, '2099-01-01', '98', '', true), /дату/);
  s = reconcile(s, a, '2026-01-02', '98', 'Неизвестное списание', true);
  const correction = s.operations.at(-1);
  assert.equal(correction.direction, -1);
  assert.equal(balances(s).accounts[a], 9800);
  assert.equal(balances(s).expense, 0);
  assert.equal(balances(s).cashflow, 0);
  assert.equal(reconciliationStatus(s, s.reconciliations[0]), 'Сверено');
  const renamed = revise(s, correction.id, { title: 'Новая причина' });
  assert.equal(
    reconciliationStatus(renamed, renamed.reconciliations[0]),
    'Сверено',
  );
  assert.throws(
    () => replaceAdjustment(s, correction.id, { type: 'income', amount: 200 }),
    /сохранять/,
  );
  assert.throws(
    () => replaceAdjustment(s, correction.id, { type: 'transfer' }),
    /реальный/,
  );
  s = replaceAdjustment(s, correction.id, {
    type: 'expense',
    amount: 200,
    title: 'Комиссия',
  });
  assert.equal(balances(s).accounts[a], 9800);
  assert.equal(balances(s).expense, 200);
  assert.equal(balances(s).cashflow, -200);
  assert.equal(
    reconciliationStatus(s, s.reconciliations[0]),
    'Требует повторной сверки',
  );
  s = reconcile(s, a, '2026-01-03', '98', '');
  assert.equal(reconciliationStatus(s, s.reconciliations.at(-1)), 'Сверено');
  s = reconcile(s, a, '2026-01-04', '99', 'Найден остаток', true);
  assert.equal(balances(s).accounts[a], 9900);
  assert.throws(() =>
    op(s, {
      type: 'adjustment',
      account: a,
      amount: 1,
      direction: 0,
      title: 'bad',
    }),
  );
  assert.ok(today().match(/^\d{4}-\d{2}-\d{2}$/));
});

test('negative opening requires explicit overdraft and remains neutral', () => {
  assert.throws(() => create(empty(), { balance: '-10' }), /Недостаточно/);
  const s = create(empty(), { balance: '-10', allowNegative: 'on' }),
    a = s.accounts[0].id;
  assert.equal(balances(s).accounts[a], -1000);
  assert.equal(balances(s).income, 0);
  assert.equal(balances(s).cashflow, 0);
  assert.throws(() =>
    op(s, { type: 'opening', account: a, amount: 0, direction: 0 }),
  );
});

test('transfer quote uses exact decimal rates and a single rounding', () => {
  let s = create();
  const a = s.accounts[0].id;
  s = create(s, { name: 'Вторая', balance: '0' });
  const b = s.accounts[1].id;
  assert.equal(transferQuote(s, a, b, 101), 101);
  s.accounts[1].currency = 'EUR';
  s.rates.EUR = '1.25';
  assert.equal(transferQuote(s, a, b, 10000), 8000);
  assert.equal(transferQuote(s, b, a, 101), 126);
  assert.throws(() => transferQuote(s, a, a, 100));
  delete s.rates.EUR;
  assert.throws(() => transferQuote(s, a, b, 100));
  s.rates.EUR = '999999999';
  assert.throws(() => transferQuote(s, a, b, 1));
});

test('account details show native signed movements and the five latest dates without changing the journal', () => {
  let s = create();
  const a = s.accounts[0].id;
  s = create(s, { name: 'Получатель', balance: '0' });
  const b = s.accounts[1].id;
  s.accounts[1].currency = 'EUR';
  s.rates.EUR = '1.25';
  for (const [date, type, amount] of [
    ['2026-01-03', 'expense', 100],
    ['2026-01-04', 'income', 200],
    ['2026-01-05', 'refund', 50],
    ['2026-01-06', 'expense', 100],
    ['2026-01-02', 'income', 500],
  ])
    s = add(s, { date, type, amount, account: a, title: date });
  s = add(s, {
    date: '2026-01-07',
    type: 'transfer',
    account: a,
    to: b,
    amount: 2500,
    received: 2000,
  });
  const transfer = s.operations.at(-1);
  assert.equal(accountMovement(transfer, a), -2500);
  assert.equal(accountMovement(transfer, b), 2000);
  const original = s.operations.map((o) => o.id);
  const recent = recentAccountOperations(s, a);
  assert.equal(recent.length, 5);
  assert.deepEqual(
    recent.map((o) => o.date),
    ['2026-01-07', '2026-01-06', '2026-01-05', '2026-01-04', '2026-01-03'],
  );
  assert.deepEqual(
    s.operations.map((o) => o.id),
    original,
  );
  assert.equal(recentAccountOperations(s, 'missing').length, 0);
  assert.equal(
    s.operations.reduce((sum, o) => sum + (accountMovement(o, a) ?? 0), 0),
    balances(s).accounts[a],
  );
  for (const [operation, expected] of [
    [{ type: 'repayment', account: a, amount: 500, cash: 625 }, -625],
    [{ type: 'adjustment', account: a, amount: 10, direction: -1 }, -10],
    [{ type: 'opening', account: a, amount: 10, direction: -1 }, -10],
    [{ type: 'purchase', account: a, amount: 10 }, null],
    [{ type: 'expense', account: b, amount: 10 }, null],
  ])
    assert.equal(accountMovement(operation, a), expected);
  s.operations.push({
    ...transfer,
    id: 'later-same-day',
    order: transfer.order + 1,
  });
  assert.equal(recentAccountOperations(s, a)[0].id, 'later-same-day');
});
test('row menu keeps archive management and restricts financial actions and deletion appropriately', () => {
  let s = create(empty(), { balance: '0' });
  let a = s.accounts[0];
  assert.ok(accountActions(s, a).some(([action]) => action === 'delete'));
  assert.ok(accountActions(s, a).some(([action]) => action === 'expense'));
  s = archiveAccount(s, a.id);
  a = s.accounts[0];
  assert.ok(!accountActions(s, a).some(([action]) => action === 'expense'));
  assert.ok(accountActions(s, a).some(([, label]) => label === 'Восстановить'));
  s = archiveAccount(s, a.id);
  s = op(s, { type: 'income', account: a.id, amount: 10 });
  assert.ok(
    !accountActions(s, s.accounts[0]).some(([action]) => action === 'delete'),
  );
});
