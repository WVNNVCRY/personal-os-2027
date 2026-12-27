import 'fake-indexeddb/auto';
import { selectFinance } from '../src/finance/metrics.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  empty,
  balances,
  validate,
  minimum,
  revise,
  safeDifference,
} from '../src/finance/core.js';
import { saveAccount } from '../src/finance/accounts.js';
import { saveOperation, deleteOperation } from '../src/finance/operations.js';
import {
  saveDebt,
  repay,
  saveDebtOperation,
  confirmObligation,
  obligationState,
  plannedPayments,
  forecastInterest,
  nextDue,
  creditLimit,
  debtTotal,
  openingPreview,
  allocate,
} from '../src/finance/debts.js';
import { db, mutate, snapshot } from '../src/finance/store.js';
import { startup } from '../src/storage/startup.js';
import { legacyApp } from './fixtures/r02.js';

const date = '2026-01-01';
function fixture(extra = {}, currency = 'USD', funds = '2000') {
  const base = {
    ...empty(),
    version: 4,
    rates: { RUB: '1', USD: '90', EUR: '100' },
  };
  const s = saveAccount(base, {
    name: 'Счёт',
    type: 'Банковский счёт',
    currency,
    balance: funds,
    date,
  });
  return saveDebt(s, {
    name: 'Долг',
    type: 'loan',
    currency: 'USD',
    date,
    balance: '1000',
    rate: '24',
    ratePeriod: 'year',
    paymentDay: '31',
    ...extra,
  });
}
const charge = (s, type, amount, day = '2026-01-02') =>
  saveDebtOperation(s, s.debts[0].id, { type, amount, date: day });
const pay = (s, amount, changes = {}, id) =>
  repay(
    s,
    s.debts[0].id,
    {
      date: '2026-01-03',
      account: s.accounts[0].id,
      amount,
      principal: amount,
      interest: '0',
      fees: '0',
      cash: amount,
      ...changes,
    },
    id,
  );
const balance = (s) => balances(s).debts[s.debts[0].id];
const period = (s, amount, start = date, due = '2026-01-31') =>
  confirmObligation(s, s.debts[0].id, { amount, start, due });

test('R15 F7.12 D03: accrual, payment, rollback and durable v4 replay', async (t) => {
  t.after(() => db.delete());
  let raw = null;
  await startup({
    storage: {
      getItem: () => raw,
      setItem(_, value) {
        raw = value;
      },
    },
    locks: { request: (_name, _opts, run) => run() },
    initial: legacyApp(),
  });
  const accrued = charge(fixture(), 'interest', '50');
  assert.equal(debtTotal(balance(accrued)), 105000);
  assert.equal(balances(accrued).expense, 450000);
  assert.equal(balances(accrued).cashflow, 0);
  const saved = await mutate(() =>
    pay(accrued, '200', { principal: '150', interest: '50' }),
  );
  db.close();
  await db.open();
  const s = await snapshot();
  assert.deepEqual(s, saved);
  const metrics = selectFinance(s);
  assert.equal(metrics.liabilities.value, 85000);
  assert.equal(metrics.cashflow.value, -20000);
  assert.equal(metrics.expense.value, 5000);
  assert.equal(selectFinance(s, { from: '2026-01-03' }).expense.value, 0);
  assert.deepEqual(balance(s), {
    principal: 85000,
    interest: 0,
    fees: 0,
    paid: 20000,
  });
  assert.equal(balances(s).cashflow, -1800000);
  assert.equal(balances(s).expense, balances(accrued).expense);
  assert.equal(balances(s).accounts[s.accounts[0].id], 180000);
  const interest = s.operations.at(-2);
  await assert.rejects(mutate((x) => deleteOperation(x, interest.id)));
  await assert.rejects(mutate((x) => revise(x, interest.id, { amount: 4999 })));
  assert.deepEqual(await snapshot(), s);
  const reversed = await mutate((x) =>
    deleteOperation(x, s.operations.at(-1).id),
  );
  assert.deepEqual(reversed, accrued);
  const corrected = await mutate((x) =>
    revise(x, interest.id, { amount: 4000 }),
  );
  assert.equal(debtTotal(balance(corrected)), 104000);
  assert.equal(balances(corrected).expense, 4000 * 90);
  assert.equal(balances(corrected).cashflow, 0);
  db.close();
  await db.open();
  assert.deepEqual(await snapshot(), corrected);
});

test('R15 F7.2: card components, fees, limits and intermediate deficits', () => {
  let s = fixture(
    {
      type: 'card',
      balance: '100',
      openingInterest: '5',
      openingFees: '2',
      limit: '110',
    },
    'USD',
    '200',
  );
  for (const [type, amount] of [
    ['purchase', '30'],
    ['creditRefund', '10'],
    ['interest', '3'],
    ['fees', '1'],
  ])
    s = charge(s, type, amount);
  assert.deepEqual(creditLimit(s.debts[0], balance(s)), {
    available: 0,
    excess: 2100,
  });
  assert.deepEqual(allocate(5000, balance(s)), {
    principal: 3900,
    interest: 800,
    fees: 300,
  });
  s = pay(s, '50', { principal: '39', interest: '8', fees: '3' });
  assert.equal(debtTotal(balance(s)), 8100);
  assert.equal(balances(s).accounts[s.accounts[0].id], 15000);
  assert.equal(15000 - debtTotal(balance(s)), 6900);
  assert.equal(balances(s).expense, 2400 * 90);
  assert.equal(balances(s).cashflow, -5000 * 90);
  assert.deepEqual(creditLimit(s.debts[0], balance(s)), {
    available: 2900,
    excess: 0,
  });
  assert.throws(() => deleteOperation(s, s.operations.at(-2).id));
  const later = charge(s, 'fees', '2', '2026-01-04');
  assert.throws(() =>
    openingPreview(later, s.debts[0].id, {
      balance: '100',
      openingInterest: '5',
      openingFees: '1',
    }),
  );
  assert.throws(() =>
    revise(later, s.operations.at(-2).id, { date: '2026-01-04' }),
  );
  assert.throws(() =>
    validate({
      ...s,
      operations: [
        ...s.operations,
        { ...s.operations[1], id: 'dup', order: 1 },
      ],
    }),
  );
  assert.throws(() =>
    debtTotal({ principal: Number.MAX_SAFE_INTEGER, interest: 1, fees: 0 }),
  );
});

test('R15 F7.3: lender split overrides suggestion, explicit links survive edits and overpayment stays local', () => {
  let s = fixture({
    balance: '500',
    openingInterest: '100',
    minimumMode: 'percent',
    minimum: '5',
  });
  const d = s.debts[0];
  assert.equal(forecastInterest(d, balance(s)), 1000);
  assert.equal(minimum(d, balance(s)), 3000);
  assert.equal(
    minimum({ ...d, minimumMode: 'fixed', minimum: '700' }, balance(s)),
    60000,
  );
  assert.equal(forecastInterest({ ...d, rate: '' }, balance(s)), null);
  assert.equal(forecastInterest({ ...d, rate: '0' }, balance(s)), 0);
  assert.equal(
    forecastInterest({ ...d, ratePeriod: 'month', rate: '2' }, balance(s)),
    1000,
  );
  s = period(period(s, '40'), '40', '2026-02-01', '2026-02-28');
  const [p, q] = s.obligations;
  s = pay(s, '15', { obligation: p.id });
  const first = s.operations.at(-1);
  s = pay(s, '5');
  assert.equal(debtTotal(balance(s)), 58000);
  assert.equal(obligationState(s, p, '2026-01-02').paid, 0);
  assert.equal(obligationState(s, p, '2026-01-03').remaining, 2500);
  s = pay(s, '30', { obligation: p.id });
  const last = s.operations.at(-1);
  assert.equal(obligationState(s, p).remaining, 0);
  assert.equal(obligationState(s, q).remaining, 4000);
  s = deleteOperation(s, last.id);
  assert.equal(obligationState(s, p).remaining, 2500);
  s = saveOperation(
    s,
    {
      ...first,
      title: 'Правка',
      amount: '15',
      cash: '15',
      principal: '10',
      interest: '5',
      fees: '0',
      obligation: undefined,
    },
    first.id,
  );
  assert.equal(obligationState(s, p).remaining, 2500);
  assert.equal(balance(s).interest, 9500);
  assert.equal(
    obligationState(pay(s, '15', { obligation: '' }, first.id), p).paid,
    0,
  );
  assert.throws(() => pay(s, '15', {}, s.operations[0].id));
  assert.throws(() => pay(s, '15', { obligation: q.id }));
  assert.throws(() => pay(s, '15', { principal: '14' }));
  assert.throws(() => pay(s, '15', { principal: '14', fees: '1' }));
  assert.throws(() => pay(s, '15', { cash: '14' }));
  assert.throws(() =>
    validate({ ...s, obligations: [p, { ...p, id: 'other' }] }),
  );
});

test('R15 F7.4: inclusive 30-day horizon and overdue statements without posting forecasts', () => {
  let s = fixture({ balance: '0' }, 'USD', '100');
  for (const [m, start, due] of [
    ['10', '2027-01-01', '2027-01-30'],
    ['15', '2027-02-01', '2027-03-02'],
    ['20', '2027-03-01', '2027-03-03'],
    ['0', '2027-01-02', '2027-01-02'],
  ])
    s = period(s, m, start, due);
  const copy = structuredClone(s);
  const asOf = '2027-01-31';
  assert.equal(obligationState(s, s.obligations[0], asOf).status, 'Просрочен');
  assert.equal(obligationState(s, s.obligations[3], asOf).status, 'Оплачен');
  assert.equal(nextDue(s.debts[0], '2027-02-01'), '2027-02-28');
  const plan = plannedPayments(s, '2027-03-02', asOf);
  assert.equal(plan.total, 2500 * 90);
  assert.equal(
    safeDifference(balances(s).accounts[s.accounts[0].id] * 90, plan.total),
    7500 * 90,
  );
  assert.deepEqual(s, copy);
});

test('R15 v4: independent source cash, unknown valuations and historical edits', () => {
  let s = fixture({}, 'EUR');
  s = { ...s, rates: { RUB: '1' } };
  s = charge(s, 'interest', '50');
  s = pay(s, '200', { interest: '50', principal: '150', cash: '175' });
  const o = s.operations.at(-1);
  assert.equal(o.rub, null);
  assert.equal(o.cashRub, null);
  assert.equal(balances(s).unvalued, 2);
  assert.equal(balance(s).principal, 85000);
  assert.equal(balances(s).accounts[o.account], 182500);
  assert.throws(() => validate({ ...s, version: 3 }));
  s = {
    ...s,
    rates: { RUB: '1', USD: '101', EUR: '110' },
    operations: s.operations.map((x) =>
      x === o ? { ...o, usd: 20000, cashUsd: 19900 } : x,
    ),
  };
  const split = pay(
    s,
    '200',
    { interest: '25', principal: '175', cash: '175' },
    o.id,
  );
  assert.deepEqual(split.operations.at(-1), {
    ...s.operations.at(-1),
    interest: 2500,
    principal: 17500,
  });
  const cash = revise(s, o.id, { cash: 18000 }).operations.at(-1);
  assert.equal(cash.usd, 20000);
  assert.equal(cash.rub, null);
  assert.equal(cash.cashUsd, undefined);
  assert.equal(cash.cashRub, 1980000);
  const edited = revise(s, o.id, {
    principal: 15100,
    amount: 20100,
  }).operations.at(-1);
  assert.equal(edited.cashUsd, 19900);
  assert.equal(edited.cashRub, null);
  assert.equal(edited.usd, undefined);
  assert.equal(edited.rub, 20100 * 101);
  assert.throws(() =>
    validate({
      ...s,
      operations: s.operations.map((x) =>
        x.id === o.id ? { ...x, cashUsd: Number.MAX_SAFE_INTEGER + 1 } : x,
      ),
    }),
  );
});

test('R15 v4: independent missing sides, known zero and overflow', () => {
  const base = fixture({}, 'EUR');
  const state = { ...base, rates: { RUB: '1', EUR: '100' } };
  const cashOnly = pay(state, '10', { cash: '9' });
  assert.equal(cashOnly.operations.at(-1).rub, null);
  assert.equal(cashOnly.operations.at(-1).cashRub, 90000);
  assert.equal(balances(cashOnly).unvalued, 0);
  const debtOnly = pay({ ...base, rates: { RUB: '1', USD: '90' } }, '10', {
    cash: '9',
  });
  assert.equal(debtOnly.operations.at(-1).rub, 90000);
  assert.equal(debtOnly.operations.at(-1).cashRub, null);
  assert.equal(balances(debtOnly).unvalued, 1);
  assert.equal(creditLimit(base.debts[0], balance(base)), null);
  assert.throws(() =>
    charge({ ...state, rates: { RUB: '1', USD: 'bad' } }, 'interest', '1'),
  );
  assert.throws(() => charge(state, 'interest', '90071992547409.91'));
  assert.throws(() => pay(base, '1', { cash: '90071992547409.91' }));
  assert.equal(
    forecastInterest(
      { ...base.debts[0], rate: '10000' },
      { principal: Number.MAX_SAFE_INTEGER },
    ),
    null,
  );
  assert.equal(
    forecastInterest({ ...base.debts[0], ratePeriod: null }, balance(base)),
    null,
  );
  const zero = saveDebt(state, {
    ...base.debts[0],
    name: 'Другой',
    balance: '0',
    date,
  });
  assert.equal(zero.operations.at(-1).rub, 0);
});
