import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  empty,
  add,
  balances,
  revise,
  validate,
  rub,
  upgradeFinance,
  valueHistorical,
  currentTotals,
  safeDifference,
} from '../src/finance/core.js';
import { saveAccount } from '../src/finance/accounts.js';
import { setManualQuotes } from '../src/finance/rates.js';
import {
  saveDebt,
  saveOpening,
  allocate,
  confirmObligation,
  obligationState,
  nearestObligation,
  repay,
  cashQuote,
  archiveDebt,
  deleteDebt,
  reorderDebts,
  nextDue,
  monthlyDate,
  forecastInterest,
  plannedPayments,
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
  minimumMode: 'fixed',
  minimum: '125',
  paymentDay: '31',
  limit: '2000',
};
function fixture(extra = {}) {
  let s = saveAccount(empty(), {
    name: 'Счёт',
    type: 'Банковский счёт',
    currency: 'RUB',
    balance: '10000',
    date: '2026-01-01',
  });
  s = saveDebt(s, { ...fields, ...extra });
  return s;
}
const operation = (s, o) => add(s, { date: '2026-01-02', ...o });
test('debt initial components are neutral; actual accrual and fees-first repayment count once', () => {
  let s = fixture({ openingInterest: '10', openingFees: '2' }),
    debt = s.debts[0].id,
    account = s.accounts[0].id;
  assert.equal(balances(s).expense, 0);
  assert.equal(balances(s).debts[debt].interest, 1000);
  s = operation(s, { type: 'interest', debt, amount: 2000 });
  s = operation(s, { type: 'fees', debt, amount: 500 });
  const split = allocate(12500, balances(s).debts[debt]);
  assert.deepEqual(split, { fees: 700, interest: 3000, principal: 8800 });
  s = repay(s, debt, {
    account,
    date: '2026-01-03',
    amount: '125',
    principal: '88',
    interest: '30',
    fees: '7',
    cash: '125',
  });
  assert.equal(balances(s).expense, 2500);
  assert.equal(balances(s).cashflow, -12500);
  assert.equal(balances(s).debts[debt].principal, 91200);
  assert.equal(forecastInterest(s.debts[0], balances(s).debts[debt]), 912);
  assert.throws(() => allocate(1000000, balances(s).debts[debt]));
  assert.throws(() => allocate(0, balances(s).debts[debt]));
  assert.throws(() =>
    repay(s, debt, {
      account,
      date: '2025-01-01',
      amount: '1',
      principal: '1',
      interest: '0',
      fees: '0',
      cash: '1',
    }),
  );
});
test('statement is fixed, partial payments reduce only its remainder; edit/delete replay and no advance to next period', () => {
  let s = fixture(),
    debt = s.debts[0].id,
    account = s.accounts[0].id;
  s = confirmObligation(s, debt, {
    start: '2026-01-01',
    due: '2026-01-31',
    amount: '125',
  });
  const period = s.obligations[0];
  s = operation(s, { type: 'purchase', debt, amount: 10000 });
  assert.equal(s.obligations[0].amount, 12500);
  s = repay(s, debt, {
    account,
    date: '2026-01-03',
    amount: '50',
    principal: '50',
    interest: '0',
    fees: '0',
    cash: '50',
    obligation: period.id,
  });
  const op = s.operations.at(-1);
  assert.equal(
    obligationState(s, period, '2026-01-10').status,
    'Частично оплачен',
  );
  assert.equal(plannedPayments(s, '2026-02-01').total, 7500);
  assert.equal(obligationState(s, period, '2026-02-02').status, 'Просрочен');
  s = confirmObligation(s, debt, {
    start: '2026-02-01',
    due: '2026-02-28',
    amount: '100',
  });
  s = repay(s, debt, {
    account,
    date: '2026-01-04',
    amount: '100',
    principal: '100',
    interest: '0',
    fees: '0',
    cash: '100',
    obligation: period.id,
  });
  assert.equal(obligationState(s, period).remaining, 0);
  assert.equal(obligationState(s, s.obligations[1]).remaining, 10000);
  assert.equal(nearestObligation(s, debt).id, s.obligations[1].id);
  s = revise(s, op.id, { amount: 1000, principal: 1000, cash: 1000 });
  assert.equal(obligationState(s, period).remaining, 1500);
  s = validate({
    ...s,
    operations: s.operations.filter((o) => o.id !== op.id),
  });
  assert.equal(obligationState(s, period).remaining, 2500);
  assert.throws(() =>
    confirmObligation(s, debt, {
      start: period.start,
      due: period.due,
      amount: '1',
    }),
  );
  assert.throws(() =>
    confirmObligation(s, debt, {
      start: '2026-02-01',
      due: '2026-01-01',
      amount: '1',
    }),
  );
  assert.throws(() =>
    confirmObligation(s, debt, {
      start: '2026-02-01',
      due: '2026-02-31',
      amount: '1',
    }),
  );
  s = confirmObligation(
    s,
    debt,
    { start: period.start, due: period.due, amount: '120' },
    period.id,
  );
  assert.equal(s.obligations[0].amount, 12000);
  assert.throws(() =>
    repay(s, debt, {
      account,
      date: '2026-01-03',
      amount: '1',
      principal: '1',
      interest: '0',
      fees: '0',
      cash: '1',
      obligation: 'missing',
    }),
  );
});
test('debt parameters, archive, order, month ends and currency locks', () => {
  let s = fixture(),
    d = s.debts[0];
  assert.throws(() => saveDebt(s, { ...fields, currency: 'EUR' }, d.id));
  assert.throws(() => deleteDebt(s, d.id));
  s = saveDebt(s, { ...fields, name: 'Новое' }, d.id);
  assert.equal(s.debts[0].id, d.id);
  s = saveOpening(s, d.id, {
    balance: '900',
    openingInterest: '1',
    openingFees: '1',
    date: '2026-01-01',
  });
  assert.equal(balances(s).debts[d.id].principal, 90000);
  s = archiveDebt(s, d.id);
  assert.equal(s.debts[0].archived, true);
  assert.throws(() =>
    operation(s, { type: 'interest', debt: d.id, amount: 1 }),
  );
  s = archiveDebt(s, d.id);
  s = saveDebt(s, { ...fields, name: 'Второй', balance: '0' });
  const second = s.debts[1];
  s = reorderDebts(s, second.id, d.id);
  assert.equal(s.debts[0].id, second.id);
  s = deleteDebt(s, second.id);
  assert.equal(s.debts.length, 1);
  assert.equal(monthlyDate(2027, 1, 31), '2027-02-28');
  assert.equal(nextDue({ paymentDay: 31 }, '2027-02-01'), '2027-02-28');
  assert.equal(nextDue({ paymentDay: 1 }, '2026-12-20'), '2027-01-01');
  assert.equal(nextDue({ due: '2027-03-01' }, '2027-02-01'), '2027-03-01');
  for (const f of [
    { name: '' },
    { type: 'bad' },
    { currency: 'BAD' },
    { minimumMode: 'bad' },
    { minimumMode: 'percent', minimum: '101' },
    { paymentDay: '32' },
    { limit: '-1' },
    { ratePeriod: 'bad' },
    { rate: 'abc' },
  ])
    assert.throws(() => saveDebt(s, { ...fields, ...f }));
  assert.throws(() => reorderDebts(s, 'missing', d.id));
  assert.throws(() => saveDebt(s, fields, 'missing'));
  assert.throws(() => saveOpening(s, 'missing', fields));
});
test('foreign repayments preserve recorded RUB cash valuation and use exact native amounts', () => {
  let s = setManualQuotes(fixture({ currency: 'RUB' }), {
      USD: '100',
      EUR: '125',
    }),
    d = s.debts[0].id;
  s = saveAccount(s, {
    name: 'Доллары',
    type: 'Наличные',
    currency: 'USD',
    balance: '100',
    date: '2026-01-01',
  });
  const account = s.accounts[1].id;
  assert.equal(cashQuote(s, d, account, 12500), 125);
  assert.throws(() => cashQuote(s, d, 'missing', 12500));
  s = repay(s, d, {
    account,
    date: '2026-01-03',
    amount: '125',
    principal: '125',
    interest: '0',
    fees: '0',
    cash: '1.25',
  });
  const op = s.operations.at(-1);
  assert.equal(op.cashRub, 12500);
  s = setManualQuotes(s, { USD: '200', EUR: '250' });
  s = repay(
    s,
    d,
    {
      account,
      date: op.date,
      amount: '125',
      principal: '125',
      interest: '0',
      fees: '0',
      cash: '1.25',
      title: 'Описание',
    },
    op.id,
  );
  assert.equal(s.operations.find((o) => o.id === op.id).cashRub, 12500);
  assert.equal(currentTotals(s).liabilities, 87500);
  assert.equal(plannedPayments(s, '2027-01-01').total, 0);
});
test('v2 migration preserves native balances and legacy USD values, flags unknown historical RUB, and runs once', () => {
  const old = {
    version: 2,
    accounts: [
      { id: 'a', name: 'USD', currency: 'USD' },
      { id: 'r', currency: 'RUB' },
    ],
    debts: [],
    categories: [],
    pending: [],
    rates: { USD: '1', RUB: '0.01' },
    operations: [
      {
        id: 'i',
        type: 'income',
        account: 'a',
        amount: 1000,
        usd: 1000,
        date: '2026-01-01',
        order: 1,
      },
      {
        id: 'r',
        type: 'expense',
        account: 'r',
        amount: 500,
        usd: 5,
        date: '2026-01-01',
        order: 2,
      },
    ],
  };
  const before = structuredClone(old),
    s = upgradeFinance(old);
  assert.deepEqual(old, before);
  assert.equal(s.baseCurrency, 'RUB');
  assert.equal(s.rates.USD, '100');
  assert.equal(s.operations[0].usd, 1000);
  assert.equal(s.operations[0].rub, null);
  assert.equal(balances(s).unvalued, 1);
  assert.equal(balances(s).expense, 500);
  assert.equal(balances(s).accounts.a, 1000);
  assert.strictEqual(upgradeFinance(s), s);
  const valued = valueHistorical(s, 'i', '90');
  assert.equal(valued.operations[0].rub, 90000);
  assert.equal(balances(valued).unvalued, 0);
  assert.equal(valued.operations[0].usd, 1000);
  assert.throws(() => valueHistorical(s, 'missing', '90'));
  assert.throws(() => valueHistorical(s, 'r', '2'));
  assert.equal(
    currentTotals(upgradeFinance({ ...old, rates: { USD: '1' } })).assets,
    null,
  );
  assert.throws(() => upgradeFinance({ ...old, version: 99 }));
  assert.throws(() =>
    rub(Number.MAX_SAFE_INTEGER, 'USD', { rates: { USD: '100' } }),
  );
});

test('confirmed statement locks currency and type even for a zero opening balance', () => {
  let s = fixture({ balance: '0' });
  const debt = s.debts[0].id;
  s = confirmObligation(s, debt, {
    start: '2026-01-01',
    due: '2026-01-31',
    amount: '10',
  });
  assert.throws(
    () => saveDebt(s, { ...fields, currency: 'EUR' }, debt),
    /закреплены историей/,
  );
  assert.throws(
    () => saveDebt(s, { ...fields, type: 'loan' }, debt),
    /закреплены историей/,
  );
});

test('current RUB totals and forecast subtraction never return unsafe money', () => {
  assert.equal(safeDifference(-Number.MAX_SAFE_INTEGER, 1), null);
  assert.equal(safeDifference(null, 0), null);
  assert.equal(safeDifference(100, 25), 75);
  const s = empty();
  s.accounts = [{ id: 'a', currency: 'RUB' }];
  s.debts = [{ id: 'd', currency: 'RUB' }];
  s.operations = [
    {
      type: 'opening',
      account: 'a',
      direction: -1,
      amount: Number.MAX_SAFE_INTEGER,
    },
    { type: 'debtOpening', debt: 'd', amount: Number.MAX_SAFE_INTEGER },
  ];
  assert.equal(currentTotals(s).net, null);
});
