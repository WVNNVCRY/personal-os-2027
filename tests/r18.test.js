import test from 'node:test';
import assert from 'node:assert/strict';
import { empty, upgradeFinance } from '../src/finance/core.js';
import {
  convertMinor,
  currentBasis,
  applyAutomatic,
  DAY,
  setManualQuotes,
} from '../src/finance/rates.js';
import {
  factSides,
  priceFact,
  valuationBindings,
} from '../src/finance/valuation.js';
import { selectFinance, previewMetrics } from '../src/finance/metrics.js';

const date = '2026-01-02';
const rates = { USD: '100', EUR: '110', RUB: '1' };
const ledger = (...operations) => ({
  ...empty(),
  version: 4,
  rates,
  accounts: ['RUB', 'USD', 'EUR'].map((currency) => ({
    id: currency,
    currency,
  })),
  operations: operations.map((o, i) => ({
    date,
    id: String(i),
    order: i,
    account: 'RUB',
    rub: null,
    ...o,
  })),
});
const expense = { type: 'expense', amount: 30000, rub: 30000 };

test('F-08 exact cross, half away from zero, identity, zero, bounds', () => {
  const usd = (n) => convertMinor(n, 'RUB', 'USD', { USD: '2' });
  assert.equal(usd(-1), -1);
  assert.equal(usd(1) + usd(1), 2);
  assert.equal(usd(2), 1);
  assert.equal(convertMinor(1, 'EUR', 'USD', { USD: '2.5', EUR: '1.49' }), 1);
  assert.equal(convertMinor(0, 'EUR', 'USD', {}), 0);
  assert.equal(convertMinor(-15, 'USD', 'USD', {}), -15);
  assert.throws(
    () => convertMinor(Number.MAX_SAFE_INTEGER, 'EUR', 'RUB', rates),
    RangeError,
  );
  for (const EUR of ['0', '-1', '1.123456789'])
    assert.throws(() => convertMinor(1, 'EUR', 'RUB', { EUR }));
});

test('F-05 transfer retains both facts, no recipient inference, reprice stock only', () => {
  const s = ledger({
    type: 'transfer',
    account: 'USD',
    to: 'EUR',
    amount: 1100,
    received: 990,
    rub: 110000,
  });
  const original = structuredClone(s);
  const a = selectFinance(s);
  assert.equal(convertMinor(1100, 'USD', 'EUR', rates), 1000);
  assert.deepEqual(
    a.history[0].map((p) => [p.amount, p.value]),
    [
      [1100, 1100],
      [990, null],
    ],
  );
  assert.equal(a.assets.parts[2].value, 1089);
  for (const key of ['income', 'expense', 'cashflow'])
    assert.equal(a[key].value, 0);
  const b = selectFinance(setManualQuotes(s, { USD: 100, EUR: 120 }));
  assert.equal(b.assets.parts[2].value, 1188);
  assert.deepEqual(b.history, a.history);
  assert.deepEqual(s, original);
});

test('F-06 repayment depends on cash only, preserve RUB through description edit', () => {
  const s = ledger(
    { type: 'debtOpening', debt: 'd', amount: 10000 },
    {
      type: 'repayment',
      account: 'USD',
      debt: 'd',
      amount: 1000,
      principal: 1000,
      interest: 0,
      fees: 0,
      cash: 1125,
      rub: 110000,
      cashRub: 112500,
    },
  );
  s.debts = [{ id: 'd', currency: 'EUR' }];
  const a = selectFinance(s);
  assert.equal(a.native.debts.d.principal, 9000);
  assert.equal(a.cashflow.value, -1125);
  assert.equal(a.expense.value, 0);
  assert.equal(a.history[1][0].value, null);
  assert.deepEqual(
    selectFinance(s, { unit: 'RUB' }).history[1].map((p) => p.value),
    [110000, 112500],
  );
  const edited = structuredClone(s);
  edited.operations[1].description = 'edit';
  edited.rates.EUR = '120';
  assert.deepEqual(selectFinance(edited).history, a.history);
  edited.accounts[1].currency = 'EUR';
  assert.equal(selectFinance(edited).cashflow.value, null);
  assert.equal(selectFinance(edited).expense.value, 0);
});

test('F-07/10 legacy, mixed coverage, period, stale binding, missing current price', () => {
  const s = ledger(
    { type: 'opening', amount: 140000 },
    { ...expense, amount: 50000, usd: 500, legacyValuation: true, rub: null },
    { ...expense, date: '2026-01-03' },
  );
  s.rates = { RUB: '1', USD: '120' };
  const a = selectFinance(s, { version: 7 });
  assert.deepEqual(
    [
      a.expense.status,
      a.expense.value,
      a.expense.known,
      a.expense.missing,
      a.expense.version,
    ],
    ['partial', 500, 1, 1, 7],
  );
  assert.equal(a.cashflow.value, -500);
  assert.equal(a.assets.value, 500);
  assert.equal(a.income.value, 0);
  assert.equal(selectFinance(s, { from: '2026-01-03' }).expense.value, null);
  delete s.rates.USD;
  const b = selectFinance(s);
  assert.equal(b.assets.status, 'partial');
  assert.equal(b.netWorth.value, null);
  assert.equal(b.expense.value, 500);
  const op = s.operations[1];
  op.valuationBindings = valuationBindings(s, op);
  op.amount++;
  assert.equal(selectFinance(s).expense.value, null);
});

test('F8 evidence binds side, currency, amount and operation date independently of quote date', () => {
  const s = ledger(expense);
  const op = s.operations[0];
  const [fact] = factSides(s, op);
  const quote = { fact, rates, date: '2026-01-01', source: 'manual' };
  assert.equal(priceFact(fact, quote), null);
  const proof = priceFact(fact, { ...quote, confirmed: true });
  op.valuations = { amount: { USD: proof } };
  assert.equal(selectFinance(s).expense.value, 300);
  for (const edit of [
    { date: '2026-01-04' },
    { account: 'EUR' },
    { amount: 100 },
    { type: 'purchase', debt: 'd' },
  ]) {
    const next = structuredClone(s);
    next.debts = [{ id: 'd', currency: 'RUB' }];
    Object.assign(next.operations[0], edit);
    assert.equal(selectFinance(next).expense.value, null);
  }
  op.usd = 301;
  assert.equal(selectFinance(s).expense.reason, 'conflict');
  assert.equal(op.valuations.amount.USD.value, 300);
  assert.equal(op.usd, 301);
});

test('Checkpoint 02 and F-10 independent deltas, proven zero, loading and error', () => {
  const s = ledger({ ...expense, rub: null });
  const after = ledger(
    { ...expense, rub: null },
    { type: 'income', amount: 400, rub: 400 },
  );
  for (const state of [s, after]) state.accounts[0].currency = 'EUR';
  assert.deepEqual(previewMetrics(s, after), {
    income: 400,
    expense: null,
    cashflow: null,
    adjustments: 0,
  });
  for (const status of ['loading', 'error', 'unavailable']) {
    const m = selectFinance(null, { status, version: 3 });
    assert.deepEqual(
      [m.income.status, m.income.value, m.income.version],
      [status, null, 3],
    );
  }
  assert.equal(selectFinance(empty()).expense.value, 0);
  const zero = selectFinance(
    ledger({ ...expense, amount: 1, usd: 0, legacyValuation: true }),
  );
  assert.equal(zero.expense.value, 0);
  assert.equal(zero.expense.known, 1);
});

test('overflow is isolated from native facts and independent totals', () => {
  const s = ledger({
    type: 'opening',
    account: 'EUR',
    amount: Number.MAX_SAFE_INTEGER,
  });
  const m = selectFinance(s);
  assert.equal(m.assets.status, 'unavailable');
  assert.equal(m.native.accounts.EUR, Number.MAX_SAFE_INTEGER);
  assert.equal(m.income.value, 0);
});

test('older provider data and replayed responses are ignored; stale basis retains dates', () => {
  const quote = {
    quotesRub: rates,
    asOf: 100,
    fetchedAt: 200,
    nextUpdateAt: 300,
    source: 'cbr-daily',
  };
  const s = {
    ...empty(),
    fx: { revision: 'a', mode: 'auto', automatic: quote },
  };
  assert.equal(applyAutomatic(s, { ...quote, asOf: 99 }, 'a'), s);
  const next = applyAutomatic(s, quote, 'a');
  assert.equal(applyAutomatic(next, quote, 'a'), next);
  assert.equal(currentBasis(next, 300).stale, true);
  assert.equal(currentBasis(next, 299).stale, false);
  assert.equal(currentBasis(next, DAY + 200).asOf, 100);
});

test('F-10 independent adjustment and cash evidence, signed partial cancellation', () => {
  const s = ledger(
    { type: 'adjustment', direction: -1, amount: 900 },
    { type: 'income', amount: 20000, usd: 200, legacyValuation: true },
    { ...expense, amount: 20000, usd: 200, legacyValuation: true },
  );
  const result = selectFinance(s);
  assert.equal(result.adjustments.value, null);
  assert.equal(result.cashflow.status, 'ready');
  assert.equal(result.cashflow.value, 0);
  assert.equal(result.expense.value, 200);
  s.operations.push({ ...expense, id: 'extra', account: 'RUB', date });
  const next = selectFinance(s);
  assert.equal(next.cashflow.status, 'partial');
  assert.equal(next.cashflow.value, 0);
  assert.equal(next.income.status, 'ready');
});

test('legacy v2 upgrade preserves an independent cash valuation and history after reopening', () => {
  const state = ledger({ ...expense, usd: 300 });
  state.version = 2;
  state.rates = { USD: '1', RUB: '0.01', EUR: '1.1' };
  delete state.operations[0].rub;
  const migrated = upgradeFinance(state);
  assert.equal(selectFinance(migrated).expense.value, 300);
  assert.deepEqual(
    selectFinance(structuredClone(migrated)).history,
    selectFinance(migrated).history,
  );
});

test('incomplete confirmed periods block A minus Q independently of A minus L', () => {
  const s = ledger({ type: 'opening', account: 'USD', amount: 10000 });
  s.debts = [{ id: 'd', currency: 'EUR' }];
  s.obligations = [
    { id: 'past', due: '2026-01-01', amount: 1000, debt: 'd' },
    { id: 'later', due: '2026-02-02', amount: 2000, debt: 'd' },
  ];
  const options = { through: '2026-02-01' };
  assert.equal(selectFinance(s, options).afterPayments.value, 8900);
  s.rates = { USD: '100', RUB: '1' };
  const m = selectFinance(s, options);
  assert.equal(m.planned.value, null);
  assert.equal(m.afterPayments.value, null);
  assert.equal(m.netWorth.value, 10000);
});

test('missing cash history preserves legacy principal and independent adjustments', () => {
  const s = ledger(
    { type: 'debtOpening', debt: 'd', amount: 9000 },
    {
      type: 'repayment',
      debt: 'd',
      amount: 300,
      principal: 300,
      fees: 0,
      interest: 0,
      cash: 330,
      legacyValuation: true,
      usd: 330,
      cashUsd: null,
    },
  );
  s.debts = [{ id: 'd', currency: 'EUR' }];
  const a = selectFinance(s);
  assert.equal(a.history[1][0].value, 330);
  assert.equal(a.cashflow.value, null);
  assert.equal(a.adjustments.value, 0);
  s.operations[1].cashUsd = 200;
  delete s.operations[1].usd;
  const b = selectFinance(s);
  assert.equal(b.cashflow.value, -200);
  assert.equal(b.history[1][0].value, null);
});

test('F-07 confirmation input fills only the missing projection and survives repricing', () => {
  const s = ledger(
    { ...expense, amount: 50000, usd: 500, legacyValuation: true },
    expense,
  );
  const before = structuredClone(s);
  const op = s.operations[1];
  const [fact] = factSides(s, op);
  const proof = priceFact(fact, {
    fact,
    rates,
    date,
    source: 'manual',
    confirmed: true,
  });
  const copy = structuredClone(s);
  copy.operations[1].valuations = { amount: { USD: proof } };
  const projected = selectFinance(
    setManualQuotes(copy, { USD: 120, EUR: 125 }),
  );
  assert.equal(projected.expense.value, 800);
  assert.equal(projected.cashflow.value, -800);
  assert.deepEqual(s, before);
  assert.deepEqual(copy.operations[0], before.operations[0]);
  assert.equal(copy.operations[1].rub, 30000);
});

test('legacy binding is retained on metadata edit and rejected on date change', () => {
  const s = ledger({ ...expense, legacyValuation: true, usd: 300 });
  const op = s.operations[0];
  op.valuationBindings = valuationBindings(s, op);
  op.description = 'edited';
  assert.equal(selectFinance(s).expense.value, 300);
  op.date = '2026-02-01';
  assert.equal(selectFinance(s).expense.value, null);
  assert.equal(selectFinance(s).expense.reason, 'obsolete');
});

test('F-10 partial inputs invalidate only their dependent total; period applies to flows', () => {
  const s = ledger(
    { type: 'income', amount: 100, account: 'USD' },
    { ...expense, date: '2026-02-01' },
  );
  const m = selectFinance(s, { from: '2026-02-01', to: '2026-02-01' });
  assert.equal(m.income.value, 0);
  assert.equal(m.native.accounts.USD, 100);
  assert.equal(m.expense.status, 'unavailable');
  assert.equal(m.cashflow.reason, 'missing-history');
  assert.equal(m.assets.value, -200);
  assert.equal(m.netWorth.value, -200);
});

test('manual precision is checked before normalization', () => {
  assert.throws(
    () => setManualQuotes(empty(), { USD: '1.000000001', EUR: '2' }),
    RangeError,
  );
});
