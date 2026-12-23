import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  empty,
  balances,
  add,
  categoryForOperation,
} from '../src/finance/core.js';
import { saveAccount, reconcile } from '../src/finance/accounts.js';
import {
  saveDebt,
  confirmObligation,
  obligationState,
} from '../src/finance/debts.js';
import {
  saveCategory,
  archiveCategory,
  deleteCategory,
  categoryUsage,
} from '../src/finance/categories.js';
import {
  saveOperation,
  deleteOperation,
  operationPreview,
  operationSignature,
  checkOperation,
  operationTypeReason,
} from '../src/finance/operations.js';
import {
  emptyFilters,
  queryJournal,
  filterError,
} from '../src/finance/journal.js';
const accountFields = {
  name: 'Карта',
  type: 'Наличные',
  currency: 'RUB',
  balance: '1000',
  date: '2026-01-01',
};
const debtFields = {
  name: 'Кредитка',
  type: 'card',
  currency: 'RUB',
  balance: '100',
  date: '2026-01-01',
  openingInterest: '0',
  openingFees: '0',
  rate: '0',
  ratePeriod: 'year',
  minimumMode: 'none',
  minimum: '0',
  paymentDay: '1',
  limit: '0',
};
function fixture() {
  let s = saveAccount(empty(), accountFields);
  s.rates.USD = '90';
  s = saveAccount(s, {
    ...accountFields,
    name: 'Доллары',
    currency: 'USD',
    balance: '10',
  });
  s = saveDebt(s, debtFields);
  return saveCategory(s, 'Еда');
}
const entry = (s, fields, id, expected) =>
  saveOperation(
    s,
    {
      date: '2026-01-02',
      title: 'Покупка',
      type: 'expense',
      amount: '10',
      account: s.accounts[0].id,
      ...fields,
    },
    id,
    expected,
  );
test('category create/rename/archive/delete maintain identity, references and frozen financial values', () => {
  let s = fixture(),
    cat = s.categories[0];
  assert.throws(() => saveCategory(s, ' еДа '), /уже/);
  assert.throws(() => saveCategory(s, '   '));
  assert.throws(() => saveCategory(s, 'x'.repeat(81)));
  assert.throws(() => saveCategory(s, 'Имя', 'missing'));
  assert.throws(() => archiveCategory(s, 'missing'));
  assert.throws(() => deleteCategory(s, 'missing'));
  s = entry(s, { category: cat.id });
  const op = structuredClone(s.operations.at(-1)),
    before = balances(s);
  assert.equal(categoryUsage(s, cat.id), 1);
  s = saveCategory(s, '  Продукты   дома ', cat.id);
  assert.equal(s.categories[0].id, cat.id);
  assert.equal(s.categories[0].name, 'Продукты дома');
  assert.deepEqual(s.operations.at(-1), op);
  assert.deepEqual(balances(s), before);
  assert.throws(() => deleteCategory(s, cat.id), /используется/);
  s = archiveCategory(s, cat.id);
  assert.throws(() => entry(s, { category: cat.id }), /активную категорию/);
  assert.throws(() => categoryForOperation(s, 'missing'), /не найдена/);
  s = entry(s, { category: cat.id, title: 'Описание исправлено' }, op.id);
  assert.equal(s.operations.find((o) => o.id === op.id).rub, op.rub);
  s = archiveCategory(s, cat.id);
  s = saveCategory(s, 'Удаляемая');
  const unused = s.categories.at(-1).id;
  s = deleteCategory(s, unused);
  assert.equal(s.categories.length, 1);
});
test('journal filters combine, include receiving transfer and archived records, ignore case and never change balances', () => {
  let s = fixture(),
    a = s.accounts[0].id,
    b = s.accounts[1].id,
    d = s.debts[0].id,
    c = s.categories[0].id;
  s = entry(s, {
    type: 'income',
    amount: '50',
    title: 'ЗАРПЛАТА',
    category: '',
  });
  s = entry(s, { title: 'Чай и кофе', category: c });
  s = entry(s, {
    type: 'transfer',
    to: b,
    received: '0.1',
    amount: '9',
    title: 'Свои деньги',
  });
  s = entry(s, {
    type: 'repayment',
    debt: d,
    amount: '5',
    cash: '5',
    principal: '5',
    interest: '0',
    fees: '0',
    obligation: '',
    title: 'Погашение',
  });
  const original = structuredClone(s),
    f = emptyFilters();
  assert.equal(queryJournal(s, { ...f, search: 'еда КОФЕ' }).length, 1);
  assert.equal(queryJournal(s, { ...f, search: 'зарплата' }).length, 1);
  assert.equal(
    queryJournal(s, {
      ...f,
      search: '  СВОИ доллары ',
      account: b,
      type: 'transfer',
      currency: 'USD',
    }).length,
    1,
  );
  assert.equal(
    queryJournal(s, {
      ...f,
      account: a,
      debt: d,
      type: 'repayment',
      from: '2026-01-02',
      to: '2026-01-02',
    }).length,
    1,
  );
  assert.equal(queryJournal(s, { ...f, category: c }).length, 1);
  assert.equal(
    queryJournal(s, { ...f, category: '__none' }).length,
    s.operations.length - 1,
  );
  assert.equal(queryJournal(s, { ...f, currency: 'USD' }).length, 1);
  assert.equal(queryJournal(s, { ...f, from: '2026-02-31' }).length, 0);
  assert.match(filterError({ ...f, from: '2026-02-31' }), /даты/);
  assert.match(
    filterError({ ...f, from: '2026-02-01', to: '2026-01-01' }),
    /позже/,
  );
  assert.equal(queryJournal(s, { ...f, to: '2025-01-01' }).length, 0);
  s.accounts[1].archived = true;
  assert.equal(
    queryJournal(s, { ...f, account: b, type: 'transfer' }).length,
    1,
  );
  s.accounts[1].archived = undefined;
  assert.deepEqual(s.operations, original.operations);
  assert.deepEqual(balances(s), balances(original));
});
test('operation edits preserve rates for metadata, change actual valuation for money and detect concurrent modification', () => {
  let s = fixture(),
    account = s.accounts[1].id;
  s = entry(s, { account, amount: '2', type: 'income' });
  const old = structuredClone(s.operations.at(-1));
  assert.equal(old.rub, 18000);
  s.rates.USD = '100';
  const preview = operationPreview(
    s,
    entry(s, { ...old, amount: '3', account }, old.id, old),
  );
  assert.equal(preview.income, 12000);
  assert.equal(preview.accounts[0].after, 1300);
  s = entry(s, { ...old, amount: '2', title: 'Правка описания' }, old.id, old);
  const updated = s.operations.find((o) => o.id === old.id);
  assert.equal(updated.rub, 18000);
  assert.equal(updated.order, old.order);
  assert.equal(updated.id, old.id);
  assert.throws(
    () => entry(s, { ...old, amount: '2' }, old.id, old),
    /изменилась/,
  );
  assert.throws(() => deleteOperation(s, old.id, old), /изменилась/);
  assert.equal(operationSignature(updated), operationSignature({ ...updated }));
  assert.throws(() => checkOperation(s, 'missing'), /не существует/);
  s = entry(s, { ...updated, amount: '3' }, old.id, updated);
  assert.equal(s.operations.find((o) => o.id === old.id).rub, 30000);
  s = deleteOperation(s, old.id);
  assert.equal(balances(s).income, 0);
});
test('initial records cannot be duplicated, debt opening components remain neutral and deletion replays dependent history', () => {
  let s = fixture(),
    a = s.accounts[0].id,
    d = s.debts[0].id;
  assert.throws(
    () => entry(s, { type: 'opening', amount: '50', account: a }),
    /уже есть/,
  );
  assert.throws(() => entry(s, { type: 'debtOpening', debt: d }), /уже есть/);
  const original = s.operations.find((o) => o.type === 'debtOpening');
  s = entry(
    s,
    {
      type: 'debtOpening',
      debt: d,
      amount: '100',
      openingInterest: '10',
      openingFees: '2',
    },
    original.id,
  );
  assert.equal(balances(s).debts[d].interest, 1000);
  assert.equal(balances(s).expense, 0);
  s = confirmObligation(s, d, {
    start: '2026-01-01',
    due: '2026-01-31',
    amount: '25',
  });
  s = entry(s, {
    type: 'repayment',
    debt: d,
    amount: '25',
    cash: '25',
    principal: '13',
    interest: '10',
    fees: '2',
    obligation: s.obligations[0].id,
  });
  const payment = s.operations.at(-1);
  assert.throws(() => deleteOperation(s, original.id), /отрицательную/);
  s = deleteOperation(s, payment.id);
  assert.equal(obligationState(s, s.obligations[0]).remaining, 2500);
  assert.equal(balances(s).cashflow, 0);
});
test('replacement of reconciliation correction preserves account balance and changes analytics once', () => {
  let s = fixture(),
    a = s.accounts[0].id;
  s = reconcile(s, a, '2026-01-02', '990', 'Неизвестно', true);
  const old = s.operations.at(-1);
  s = entry(
    s,
    { type: 'expense', amount: '10', title: 'Комиссия' },
    old.id,
    old,
  );
  assert.equal(balances(s).accounts[a], 99000);
  assert.equal(balances(s).expense, 1000);
  assert.equal(balances(s).adjustments, 0);
  assert.throws(
    () => entry(s, { type: 'adjustment', amount: '1', direction: '-1' }),
    /сверку/,
  );
  assert.throws(() => entry(s, { title: ' ' }), /Описание/);
});
test('type availability and monetary overflow are checked without writing a partial record', () => {
  const s = fixture();
  assert.match(operationTypeReason(empty(), 'expense'), /счёт/);
  assert.match(
    operationTypeReason(saveAccount(empty(), accountFields), 'transfer'),
    /два/,
  );
  assert.match(
    operationTypeReason(saveAccount(empty(), accountFields), 'repayment'),
    /долг/,
  );
  assert.match(
    operationTypeReason(saveAccount(empty(), accountFields), 'purchase'),
    /кредитку/,
  );
  assert.match(operationTypeReason(s, 'opening'), /созданы/);
  assert.match(operationTypeReason(s, 'debtOpening'), /созданы/);
  assert.equal(operationTypeReason(s, 'expense'), '');
  assert.equal(
    operationTypeReason(empty(), 'expense', { type: 'expense' }),
    '',
  );
  const zero = saveDebt(saveAccount(empty(), accountFields), {
    ...debtFields,
    balance: '0',
  });
  assert.match(operationTypeReason(zero, 'repayment'), /задолженности/);
  assert.match(operationTypeReason(zero, 'creditRefund'), /основного долга/);
  const huge = saveAccount(empty(), {
    ...accountFields,
    balance: '90071992547409.91',
  });
  assert.throws(
    () => entry(huge, { type: 'income', amount: '0.02' }),
    /размер суммы/,
  );
  assert.equal(huge.operations.length, 1);
  assert.throws(() => saveOperation(s, { type: 'unknown' }), /тип/);
});
