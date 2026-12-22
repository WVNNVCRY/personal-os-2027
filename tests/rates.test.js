import { test } from 'node:test';
import assert from 'node:assert/strict';
import { empty, add, balances, revise } from '../src/finance/core.js';
import {
  activeQuote,
  applyAutomatic,
  DAY,
  divideDecimal,
  fetchQuotes,
  internalRates,
  MIN_INTERVAL,
  needsRefresh,
  normalizeQuotes,
  parseProvider,
  setManualQuotes,
  setOtherQuote,
  setRateMode,
} from '../src/finance/rates.js';
const now = Date.now();
const er = (rub = 100, eur = 0.8) => ({
  result: 'success',
  base_code: 'USD',
  rates: { USD: 1, RUB: rub, EUR: eur },
  time_last_update_unix: Math.floor((now - 1000) / 1000),
  time_next_update_unix: Math.floor((now + DAY) / 1000),
});
const cbr = () => ({
  Date: new Date(now - 1000).toISOString(),
  Valute: {
    USD: { Value: 1000, Nominal: 10 },
    EUR: { Value: 125, Nominal: 1 },
  },
});
const response = (body) => ({ ok: true, json: async () => body });

test('decimal RUB quotes convert to USD per unit without floating point money arithmetic', () => {
  assert.equal(divideDecimal('100', '0.8'), '125');
  assert.equal(divideDecimal('1', '3'), '0.33333333');
  assert.equal(divideDecimal('1', '6'), '0.16666667');
  assert.equal(divideDecimal(' 100,25 '), '100.25');
  assert.deepEqual(internalRates({ USD: '100', EUR: '125' }), {
    USD: '100',
    EUR: '125',
    RUB: '1',
  });
  for (const value of [
    '0',
    '-1',
    'NaN',
    'Infinity',
    '1e3',
    '1.1234567890123',
    undefined,
  ])
    assert.throws(() => divideDecimal(value));
  assert.throws(() => divideDecimal('0.000000000001', '99999999999999'));
  assert.throws(() => divideDecimal('99999999999999', '0.000000000001'));
  assert.throws(() => normalizeQuotes(null));
});
test('provider adapters handle quote direction, CBR nominal and full response validation', () => {
  const a = parseProvider(er(), 'exchange-rate-api', now),
    b = parseProvider(cbr(), 'cbr-daily', now);
  assert.deepEqual(a.quotesRub, { USD: '100', EUR: '125', RUB: '1' });
  assert.deepEqual(a.quotesRub, b.quotesRub);
  for (const payload of [
    { ...er(), result: 'error' },
    { ...er(), base_code: 'RUB' },
    { ...er(), rates: { USD: 1, RUB: 100 } },
    { ...er(), time_last_update_unix: 0 },
    { ...er(), time_next_update_unix: 0 },
    { ...er(), time_next_update_unix: now / 1000 + (3 * DAY) / 1000 },
  ])
    assert.throws(() => parseProvider(payload, 'exchange-rate-api', now));
  assert.throws(() =>
    parseProvider(
      {
        ...cbr(),
        Valute: { USD: { Value: 100 }, EUR: { Value: 125, Nominal: 1 } },
      },
      'cbr-daily',
      now,
    ),
  );
  assert.throws(() =>
    parseProvider({ ...cbr(), Date: 'bad' }, 'cbr-daily', now),
  );
  assert.throws(() => parseProvider(er(), 'unknown', now));
});
test('manual mode, additional currencies, automatic mode and staleness preserve coherent RUB reference', () => {
  let s = setManualQuotes(empty(), { USD: '100', EUR: '125' }, now);
  assert.equal(needsRefresh(s, now + 2 * DAY), false);
  assert.equal(activeQuote(s).source, 'manual');
  s = setOtherQuote(s, 'gbp', '150');
  assert.equal(s.rates.GBP, '150');
  assert.throws(() => setOtherQuote(s, 'USD', '1'));
  assert.throws(() => setOtherQuote(s, 'bad code', '1'));
  assert.throws(() => setOtherQuote(empty(), 'GBP', '100'));
  assert.throws(() => setRateMode(s, 'unknown'));
  const q = parseProvider(er(200), 'exchange-rate-api', now);
  s = { ...s, fx: { ...s.fx, automatic: q } };
  s = setRateMode(s, 'auto');
  assert.equal(s.rates.RUB, '1');
  assert.equal(s.rates.GBP, '150');
  assert.equal(needsRefresh(s, now), false);
  assert.equal(needsRefresh(s, now + 2 * DAY), true);
  s = { ...s, fx: { ...s.fx, retryAt: now + MIN_INTERVAL } };
  assert.equal(needsRefresh(s, now), false);
  s = setRateMode(s, 'manual');
  assert.equal(s.rates.RUB, '1');
  assert.equal(
    activeQuote({
      baseCurrency: 'RUB',
      rates: { USD: '100', EUR: '125', RUB: '1' },
    }).quotesRub.EUR,
    '125',
  );
  assert.equal(activeQuote(empty()), null);
  assert.equal(needsRefresh(empty(), now), true);
  assert.throws(() => internalRates({ USD: 100, EUR: 125 }, { USD: 1 }));
});
test('automatic quotes cannot overwrite manual choices or a reset; old operations keep USD values', () => {
  let s = setManualQuotes(empty(), { USD: '100', EUR: '125' }, now);
  s.accounts = [{ id: 'a', currency: 'EUR' }];
  s = add(s, {
    type: 'opening',
    account: 'a',
    amount: 10000,
    date: '2026-12-01',
  });
  s = add(s, {
    type: 'expense',
    account: 'a',
    amount: 1000,
    date: '2026-12-01',
    title: 'old',
  });
  const original = structuredClone(s.operations);
  s = setRateMode(s, 'auto');
  const revision = s.fx.revision;
  s = applyAutomatic(
    s,
    parseProvider(er(120, 1), 'exchange-rate-api', now),
    revision,
  );
  assert.deepEqual(s.operations, original);
  assert.equal(balances(s).expense, 125000);
  const old = s.operations[1];
  s = revise(s, old.id, { title: 'updated description' });
  assert.equal(s.operations[1].rub, 125000);
  assert.equal(s.operations[1].id, old.id);
  assert.equal(s.operations[1].order, old.order);
  s = revise(s, old.id, { amount: 2000 });
  assert.equal(balances(s).expense, 240000);
  assert.throws(() => revise(s, 'missing', { title: 'x' }));
  const manual = setRateMode(s, 'manual');
  assert.strictEqual(
    applyAutomatic(
      manual,
      parseProvider(er(), 'exchange-rate-api', now),
      revision,
    ),
    manual,
  );
  const cleared = empty();
  assert.strictEqual(
    applyAutomatic(
      cleared,
      parseProvider(er(), 'exchange-rate-api', now),
      revision,
    ),
    cleared,
  );
});
test('repayment description edits preserve historical cashflow and chronology', () => {
  let s = setManualQuotes(empty(), { USD: 100, EUR: 125 }, now);
  s.accounts = [{ id: 'a', currency: 'EUR' }];
  s.debts = [{ id: 'd', currency: 'USD' }];
  s = add(s, {
    type: 'debtOpening',
    debt: 'd',
    amount: 10000,
    date: '2026-12-01',
  });
  s = add(s, {
    type: 'repayment',
    account: 'a',
    debt: 'd',
    amount: 1000,
    principal: 1000,
    interest: 0,
    fees: 0,
    cash: 800,
    cashRub: 1000,
    date: '2026-12-01',
  });
  const id = s.operations[1].id;
  s = setManualQuotes(s, { USD: 100, EUR: 150 }, now);
  s = revise(s, id, { title: 'note' });
  assert.equal(balances(s).cashflow, -100000);
  s = revise(s, id, { cash: 1000 });
  assert.equal(balances(s).cashflow, -150000);
});
test('fetch uses a validated backup on a primary error, invalid payload or timeout', async () => {
  let count = 0;
  const quote = await fetchQuotes({
    now: () => now,
    fetcher: async () => {
      if (++count === 1) return { ok: false, status: 503 };
      return response(cbr());
    },
  });
  assert.equal(count, 2);
  assert.equal(quote.source, 'cbr-daily');
  const timed = await fetchQuotes({
    now: () => now,
    timeoutMs: 5,
    fetcher: (url, { signal }) =>
      url.includes('open.er-api')
        ? new Promise((resolve, reject) =>
            signal.addEventListener('abort', () =>
              reject(Object.assign(Error('timeout'), { name: 'AbortError' })),
            ),
          )
        : Promise.resolve(response(cbr())),
  });
  assert.equal(timed.source, 'cbr-daily');
  await assert.rejects(
    fetchQuotes({ fetcher: async () => response({}) }),
    /Не удалось получить курсы/,
  );
});
