import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './fixtures/pre-start.js';
import { db, mutate, snapshot } from '../src/finance/store.js';
import { empty, add, revise, upgradeFinance } from '../src/finance/core.js';
import { saveDebt, repay } from '../src/finance/debts.js';
import { saveAccount } from '../src/finance/accounts.js';
import { saveOperation } from '../src/finance/operations.js';
import { selectFinance } from '../src/finance/metrics.js';
import { setManualQuotes, proposal } from '../src/finance/rates.js';
import { factSides, historicalSide } from '../src/finance/valuation.js';
import { confirmHistory, previewQuote } from '../src/finance/confirmation.js';

const date = '2026-01-02';
function ledger() {
  const s = saveAccount(empty(), {
    name: 'Счёт',
    type: 'Наличные',
    currency: 'RUB',
    balance: '1500',
    date: '2026-01-01',
  });
  return add(s, {
    type: 'expense',
    account: s.accounts[0].id,
    date,
    amount: 30000,
    title: 'Расход',
  });
}
function quote(s, o = s.operations.at(-1), index = 0) {
  const fact = factSides(s, o)[index];
  return {
    fact,
    date: fact.date,
    source: 'manual-historical',
    rates: { RUB: '1', USD: '100', EUR: '110' },
    confirmed: true,
  };
}
test('R20 F7.13 migration, partial expense, explicit group and stale facts', () => {
  const s = ledger();
  s.operations[1].amount = 50000;
  s.operations[1].rub = 50000;
  const old = upgradeFinance({
    ...s,
    version: 2,
    rates: { USD: '1', RUB: '0.01' },
    operations: s.operations.map((o) => ({ ...o, usd: o.amount / 100 })),
  });
  const row = old.operations.at(-1);
  const mixed = add(old, {
    type: 'expense',
    account: row.account,
    date,
    amount: 30000,
  });
  const q = quote(mixed);
  assert.equal(selectFinance(mixed).expense.status, 'partial');
  assert.equal(previewQuote(q).value, 300);
  for (const bad of [
    { confirmed: false },
    { date: '2026-01-01' },
    { fact: { ...q.fact, amount: 1 } },
    {
      rates: { USD: '0.00000001', RUB: '1' },
      fact: { ...q.fact, currency: 'EUR' },
    },
  ])
    assert.throws(() => confirmHistory(mixed, [q, { ...q, ...bad }]));
  assert.equal(mixed.operations.at(-1).usd, undefined);
  const next = confirmHistory(mixed, [q]);
  const refreshed = selectFinance(
    setManualQuotes(next, { USD: 120, EUR: 110 }),
  );
  assert.equal(refreshed.expense.value, 800);
  assert.equal(refreshed.cashflow.value, -800);
  assert.deepEqual(next.operations[1], row);
  assert.equal(selectFinance(next).expense.value, 800);
  assert.throws(() => confirmHistory(next, [q]));
  assert.throws(() =>
    confirmHistory(revise(mixed, q.fact.id, { amount: 1 }), [q]),
  );
});
test('R20 F7.14 dated proposal and editor consent, edit invalidation', () => {
  const s = ledger(),
    q = quote(s);
  assert.equal(
    proposal(
      setManualQuotes(s, { USD: 100, EUR: 110 }, Date.parse('2026-01-03')),
      q.fact,
    ),
    null,
  );
  const offered = proposal(
    setManualQuotes(s, { USD: 100, EUR: 110 }, Date.parse(date)),
    q.fact,
  );
  assert.equal(previewQuote(offered).value, 300);
  const accepted = confirmHistory(s, [{ ...offered, confirmed: true }]);
  assert.equal(
    accepted.operations.at(-1).valuations.amount.USD.asOf,
    Date.parse(date),
  );
  assert.throws(() => confirmHistory(s, [offered]));
  const fields = {
    date,
    account: q.fact.entity,
    title: 'Тест',
    amount: '300',
    type: 'expense',
  };
  const draft = saveOperation(s, fields).operations.at(-1);
  const saved = saveOperation(s, {
    ...fields,
    confirmations: [quote(s, draft)],
  });
  const row = saved.operations.at(-1);
  assert.equal(row.usd, 300);
  assert.deepEqual(
    revise(saved, row.id, { title: 'Описание' }).operations.at(-1).valuations,
    row.valuations,
  );
  for (const change of [{ date: '2026-01-03' }, { amount: 100 }]) {
    const edited = revise(saved, row.id, change);
    assert.equal(edited.operations.at(-1).usd, undefined);
    assert.equal(
      confirmHistory(edited, [quote(edited)]).operations.at(-1).usd,
      change.amount ? 1 : 300,
    );
  }
});
test('R20 F-06 independent repayment sides and overflow', () => {
  const base = ledger();
  const opened = saveDebt(
    { ...base, version: 4, rates: { RUB: '1', USD: '100', EUR: '110' } },
    {
      name: 'Долг',
      type: 'loan',
      currency: 'EUR',
      date: '2026-01-01',
      balance: '1000',
      rate: '24',
      ratePeriod: 'year',
      paymentDay: '31',
    },
  );
  const s = repay(opened, opened.debts[0].id, {
    account: opened.accounts[0].id,
    date,
    amount: '10',
    principal: '10',
    interest: '0',
    fees: '0',
    cash: '1125',
  });
  const row = s.operations.at(-1);
  const a = quote(s, row),
    b = quote(s, row, 1);
  const first = confirmHistory(s, [b]);
  const both = confirmHistory(first, [a]);
  const changed = revise(both, row.id, { cash: 110000 }).operations.at(-1);
  assert.equal(changed.usd, 1100);
  assert.equal(changed.cashUsd, undefined);
  assert.equal(previewQuote(a).value, 1100);
  assert.equal(previewQuote(b).value, 1125);
  assert.equal(
    historicalSide(
      s,
      { ...row, valuations: { amount: { USD: previewQuote(a) } } },
      b.fact,
    ).value,
    null,
  );
  assert.throws(
    () =>
      previewQuote({
        ...a,
        rates: { EUR: '99999999999999', USD: '0.00000001' },
      }),
    RangeError,
  );
});
test('R20 R04 atomic group, conflict and reread', async () => {
  await ready();
  try {
    await mutate(() => ledger());
    db.close();
    await db.open();
    const before = await snapshot();
    assert.equal(selectFinance(before).expense.value, null);
    assert.equal(before.operations.at(-1).amount, 30000);
    const group = before.operations.map((o) => quote(before, o));
    await assert.rejects(
      mutate((s) => confirmHistory(s, [...group, group[0]]), before),
    );
    assert.deepEqual((await snapshot()).operations, before.operations);
    await mutate((s) => confirmHistory(s, group), before);
    await assert.rejects(
      mutate((s) => confirmHistory(s, group), before),
      (e) => e.code === 'stale_base',
    );
    db.close();
    await db.open();
    const saved = await snapshot();
    assert.equal(saved.operations.at(-1).valuations.amount.USD.value, 300);
    assert.equal(selectFinance(saved).expense.value, 300);
  } finally {
    await db.delete();
  }
});

test('R20 no current conversion on editor save, native USD and independent transfer legs', () => {
  const s = ledger();
  const foreign = saveAccount(
    { ...s, rates: { RUB: '1', EUR: '130', USD: '120' } },
    {
      name: 'Евро',
      type: 'Наличные',
      currency: 'EUR',
      balance: '100',
      date: '2026-01-01',
    },
  );
  const fields = {
    date,
    account: foreign.accounts.at(-1).id,
    type: 'expense',
    amount: '10',
    title: 'Без курса',
    confirmations: [],
  };
  const missing = saveOperation(foreign, fields);
  const row = missing.operations.at(-1);
  assert.equal(row.rub, null);
  assert.equal(row.usd, undefined);
  assert.equal(missing.rates.EUR, '130');
  const q = quote(missing);
  const saved = confirmHistory(missing, [q]);
  assert.equal(saved.operations.at(-1).rub, 110000);
  assert.equal(saved.operations.at(-1).usd, 1100);
  const updated = saveOperation(
    saved,
    { ...fields, account: s.accounts[0].id },
    row.id,
  );
  assert.equal(updated.operations.at(-1).usd, undefined);
  assert.throws(() => confirmHistory(updated, [q]));
  const transfer = saveOperation(foreign, {
    ...fields,
    type: 'transfer',
    to: s.accounts[0].id,
    received: '1125',
  });
  const to = quote(transfer, transfer.operations.at(-1), 1);
  const result = confirmHistory(transfer, [to, quote(transfer)]).operations.at(
    -1,
  );
  assert.equal(result.valuations.received.USD.value, 1125);
  assert.equal(result.usd, 1100);
  assert.equal(result.received, 112500);
  assert.equal(selectFinance(transfer).expense.status, 'unavailable');
});

test('R20 group preserves prior history, rejects changed facts and never writes an unavailable zero', () => {
  const s = ledger();
  const [first, last] = s.operations;
  const a = quote(s, first),
    b = quote(s, last);
  const known = confirmHistory(s, [a]);
  const history = structuredClone(known.operations[0]);
  assert.throws(() => confirmHistory(known, [b, a]));
  assert.deepEqual(known.operations[0], history);
  assert.equal(known.operations[1].usd, undefined);
  assert.equal(selectFinance(known).expense.value, null);
  const saved = confirmHistory(known, [b]);
  assert.deepEqual(saved.operations[0], history);
  const later = revise(saved, last.id, { date: '2026-01-03' });
  assert.equal(selectFinance(later).expense.value, null);
  assert.throws(() => confirmHistory(later, [b]));
  const confirmed = confirmHistory(later, [quote(later)]);
  assert.equal(
    confirmed.operations.at(-1).valuations.amount.USD.date,
    '2026-01-03',
  );
  assert.equal(selectFinance(confirmed).expense.value, 300);
  assert.throws(() => confirmHistory(s, []));
  assert.throws(() => previewQuote({ ...b, date: '2026-01-03' }));
  assert.throws(() =>
    confirmHistory(s, [
      { ...b, source: 'manual', asOf: Date.parse('2026-01-03') },
    ]),
  );
  assert.throws(() => confirmHistory(s, [{ ...b, source: '' }]));
});

test('R20 F-10 unreadable or overflowing evidence stays unavailable', () => {
  const s = ledger();
  const saved = confirmHistory(s, [quote(s)]);
  const row = saved.operations.at(-1);
  const proof = row.valuations.amount.USD;
  for (const [rates, reason] of [
    [{ USD: 'bad' }, 'unverified'],
    [{ USD: '0.000000001' }, 'overflow'],
  ]) {
    const damaged = {
      ...row,
      valuations: { amount: { USD: { ...proof, rates } } },
    };
    const state = { ...saved, operations: [saved.operations[0], damaged] };
    const side = historicalSide(state, damaged, quote(state).fact);
    assert.equal(side.reason, reason);
    assert.equal(side.value, null);
    assert.equal(selectFinance(state).expense.value, null);
    assert.throws(() => confirmHistory(state, [quote(state)]));
  }
});
