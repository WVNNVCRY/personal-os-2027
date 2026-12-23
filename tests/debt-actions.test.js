import { test } from 'node:test';
import assert from 'node:assert/strict';
import { empty, balances, revise, validate } from '../src/finance/core.js';
import { saveAccount } from '../src/finance/accounts.js';
import {
  saveDebt,
  debtActions,
  debtActionReason,
  debtMovement,
  saveDebtOperation,
  openingPreview,
  confirmObligation,
  deleteObligation,
  deleteDebtOperation,
  archiveDebt,
  repay,
  obligationState,
} from '../src/finance/debts.js';
const fields = {
  name: 'Кредитка',
  type: 'card',
  currency: 'RUB',
  balance: '1000',
  openingInterest: '0',
  openingFees: '0',
  date: '2026-01-01',
  rate: '12',
  ratePeriod: 'year',
  minimumMode: 'none',
  minimum: '0',
  paymentDay: '1',
  limit: '0',
};
function fixture(extra = {}) {
  return saveDebt(empty(), { ...fields, ...extra });
}
function account(s) {
  return saveAccount(s, {
    name: 'Основной',
    type: 'Наличные',
    currency: 'RUB',
    balance: '10000',
    date: '2026-01-01',
  });
}
const operation = (s, type, amount) =>
  saveDebtOperation(s, s.debts[0].id, {
    type,
    amount,
    date: '2026-01-02',
    title: type,
  });
test('debt actions have type and availability semantics; archive leaves only history management', () => {
  let s = fixture({ balance: '0' }),
    d = s.debts[0];
  assert.match(debtActionReason(s, d, 'repay'), /Нет задолженности/);
  assert.match(debtActionReason(s, d, 'creditRefund'), /основного долга/);
  assert.equal(debtActionReason(s, d, 'interest'), '');
  assert.ok(debtActions(s, d).some(([a]) => a === 'delete'));
  s = fixture();
  d = s.debts[0];
  assert.match(debtActionReason(s, d, 'repay'), /счёт/);
  s = account(s);
  assert.equal(debtActionReason(s, d, 'repay'), '');
  assert.equal(debtActionReason(s, d, 'creditRefund'), '');
  assert.equal(debtActionReason(s, d, 'opening'), '');
  assert.match(
    debtActionReason({ ...s, operations: [] }, d, 'opening'),
    /отсутствует/,
  );
  assert.match(debtActionReason(s, undefined, 'repay'), /не найден/);
  s = archiveDebt(s, d.id);
  d = s.debts[0];
  assert.match(debtActionReason(s, d, 'statement'), /архива/);
  assert.ok(!debtActions(s, d).some(([a]) => a === 'repay'));
  assert.ok(debtActions(s, d).some(([, label]) => label === 'Восстановить'));
  for (const type of ['loan', 'personal']) {
    s = fixture({ type });
    d = s.debts[0];
    assert.ok(!debtActions(s, d).some(([a]) => a === 'purchase'));
    assert.match(debtActionReason(s, d, 'purchase'), /кредиток/);
  }
});
test('actual credit purchases, refunds and accruals have separate accounting; refund cannot create a negative principal', () => {
  let s = fixture(),
    id = s.debts[0].id;
  s = operation(s, 'purchase', '100');
  s = operation(s, 'creditRefund', '20');
  s = operation(s, 'interest', '10');
  s = operation(s, 'fees', '2');
  assert.deepEqual(balances(s).debts[id], {
    principal: 108000,
    interest: 1000,
    fees: 200,
    paid: 0,
  });
  assert.equal(balances(s).expense, 9200);
  assert.equal(balances(s).cashflow, 0);
  assert.throws(() => operation(s, 'creditRefund', '1081'), /превышает/);
  assert.throws(() => operation(s, 'interest', '0'), /больше нуля/);
  assert.throws(() => operation(s, 'income', '1'), /действие долга/);
  assert.throws(
    () =>
      saveDebtOperation(s, 'missing', {
        type: 'fees',
        amount: '1',
        date: '2026-01-02',
      }),
    /не найдена/,
  );
  assert.throws(
    () =>
      saveDebtOperation(
        s,
        id,
        { type: 'fees', amount: '1', date: '2026-01-02' },
        'missing',
      ),
    /не найдена/,
  );
  assert.throws(
    () => operation(fixture({ type: 'loan' }), 'purchase', '1'),
    /кредиток/,
  );
  const op = s.operations.at(-1);
  s = archiveDebt(s, id);
  assert.throws(() => operation(s, 'fees', '1'), /архива/);
  s = saveDebtOperation(
    s,
    id,
    { type: 'fees', amount: '2', date: op.date, title: 'Уточнение' },
    op.id,
  );
  assert.equal(s.operations.find((o) => o.id === op.id).title, 'Уточнение');
});
test('statement correction keeps its ID, rejects duplicates, and linked periods cannot be deleted', () => {
  let s = account(fixture()),
    id = s.debts[0].id;
  s = confirmObligation(s, id, {
    start: '2026-01-01',
    due: '2026-01-31',
    amount: '125',
  });
  const period = s.obligations[0];
  assert.throws(
    () =>
      confirmObligation(s, id, {
        start: period.start,
        due: '2026-02-01',
        amount: '125',
      }),
    /уже/,
  );
  assert.throws(() => deleteObligation(s, id, 'missing'), /не найден/);
  assert.throws(() => deleteDebtOperation(s, id, 'missing'), /не найдена/);
  s = repay(s, id, {
    account: s.accounts[0].id,
    date: '2026-01-03',
    amount: '50',
    principal: '50',
    interest: '0',
    fees: '0',
    cash: '50',
    obligation: period.id,
  });
  s = confirmObligation(
    s,
    id,
    { start: period.start, due: period.due, amount: '100' },
    period.id,
  );
  assert.equal(s.obligations[0].id, period.id);
  assert.equal(obligationState(s, s.obligations[0]).remaining, 5000);
  assert.throws(() => deleteObligation(s, id, period.id), /погашения/);
  assert.throws(
    () =>
      confirmObligation(
        s,
        id,
        { start: '2026-01-04', due: period.due, amount: '100' },
        period.id,
      ),
    /периоду/,
  );
  s = archiveDebt(s, id);
  assert.throws(
    () =>
      confirmObligation(s, id, {
        start: '2026-02-01',
        due: '2026-02-28',
        amount: '10',
      }),
    /архива/,
  );
  s = confirmObligation(
    s,
    id,
    { start: period.start, due: period.due, amount: '90' },
    period.id,
  );
  assert.equal(obligationState(s, s.obligations[0]).remaining, 4000);
  s = deleteDebtOperation(
    s,
    id,
    s.operations.find((o) => o.type === 'repayment').id,
  );
  s = deleteObligation(s, id, period.id);
  assert.equal(s.obligations.length, 0);
  assert.equal(balances(s).cashflow, 0);
});
test('opening preview contains components, is neutral and leaves originals untouched; replay protects already paid accrual', () => {
  let s = account(fixture({ openingInterest: '10', openingFees: '2' })),
    id = s.debts[0].id;
  const copy = structuredClone(s);
  assert.deepEqual(
    openingPreview(s, id, {
      balance: '900',
      openingInterest: '20',
      openingFees: '3',
    }),
    { principal: 90000, interest: 2000, fees: 300 },
  );
  assert.deepEqual(s, copy);
  assert.equal(balances(s).expense, 0);
  assert.throws(
    () =>
      openingPreview(s, id, {
        balance: '-1',
        openingInterest: '0',
        openingFees: '0',
      }),
    /отрицательными/,
  );
  assert.throws(() => openingPreview(s, 'missing', {}), /отсутствует/);
  s = repay(s, id, {
    account: s.accounts[0].id,
    date: '2026-01-03',
    amount: '12',
    principal: '0',
    interest: '10',
    fees: '2',
    cash: '12',
  });
  assert.throws(
    () =>
      openingPreview(s, id, {
        balance: '1000',
        openingInterest: '0',
        openingFees: '0',
      }),
    /погашения/,
  );
  assert.throws(
    () =>
      deleteDebtOperation(
        s,
        id,
        s.operations.find((o) => o.type === 'debtOpening').id,
      ),
    /отрицательную/,
  );
});
test('history uses signed debt movement including initial components and archive cannot be a new operation destination', () => {
  assert.equal(
    debtMovement({
      type: 'debtOpening',
      amount: 100,
      openingInterest: 10,
      openingFees: 2,
    }),
    112,
  );
  assert.equal(debtMovement({ type: 'repayment', amount: 50 }), -50);
  assert.equal(debtMovement({ type: 'creditRefund', amount: 20 }), -20);
  assert.equal(debtMovement({ type: 'interest', amount: 10 }), 10);
  assert.equal(debtMovement({ type: 'expense', amount: 10 }), null);
  let s = fixture();
  const first = s.debts[0].id;
  s = operation(s, 'interest', '10');
  const operationId = s.operations.at(-1).id;
  s = saveDebt(s, { ...fields, name: 'Другой' });
  const other = s.debts[1].id;
  s = archiveDebt(s, other);
  assert.throws(() => revise(s, operationId, { debt: other }), /активный долг/);
  assert.equal(validate(s).debts.length, 2);
  assert.equal(balances(s).debts[first].interest, 1000);
});
