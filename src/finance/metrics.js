import { balances, safeDifference, compareOperations } from './core.js';
import { currentBasis, convertMinor } from './rates.js';
import { factSides, historicalSide } from './valuation.js';

import { debtTotal, obligationState } from './debts.js';

const flows = {
  income: { income: 1, cashflow: 1 },
  expense: { expense: 1, cashflow: -1 },
  refund: { expense: -1, cashflow: 1 },
  purchase: { expense: 1 },
  creditRefund: { expense: -1 },
  interest: { expense: 1 },
  fees: { expense: 1 },
  repayment: { cashflow: -1 },
};
const keys = ['income', 'expense', 'cashflow', 'adjustments'];

function summarize(parts, context) {
  const known = parts.filter((p) => p.value != null);
  const missing = parts.length - known.length;
  const subtotal = Number(
    known.reduce((sum, p) => sum + BigInt(p.value) * BigInt(p.sign), 0n),
  );
  const overflow = !Number.isSafeInteger(subtotal);
  const status =
    overflow || parts.some((p) => p.reason === 'overflow')
      ? 'unavailable'
      : !missing
        ? 'ready'
        : known.length
          ? 'partial'
          : 'unavailable';
  return {
    ...context,
    status,
    value: status === 'unavailable' ? null : subtotal,
    reason: overflow
      ? 'overflow'
      : (parts.find((p) => p.value == null)?.reason ?? null),
    known: known.length,
    missing,
    parts,
  };
}

export function difference(left, right) {
  const info = { unit: left.unit, version: left.version };
  if (
    left.version !== right.version ||
    left.unit !== right.unit ||
    left.status !== 'ready' ||
    right.status !== 'ready'
  )
    return {
      ...info,
      status: 'unavailable',
      value: null,
      reason: 'incomplete-input',
    };
  const value = safeDifference(left.value, right.value);
  return {
    ...info,
    value,
    status: value === null ? 'unavailable' : 'ready',
    reason: value === null ? 'overflow' : null,
  };
}

// Validated ledger snapshot. Period filters flows, closing date filters stocks.
export function selectFinance(
  state,
  {
    unit = 'USD',
    version = null,
    from = '',
    to = '9999-12-31',
    now = Date.now(),
    through,
    status = state ? 'ready' : 'loading',
    privacy = false,
  } = {},
) {
  const context = {
    unit,
    version,
    from,
    to,
    privacy,
    pending: state?.pending?.length ?? 0,
  };
  const names = [
    ...keys,
    'assets',
    'liabilities',
    'netWorth',
    'planned',
    'afterPayments',
  ];
  if (status !== 'ready' || !state || !['USD', 'RUB'].includes(unit)) {
    const phase =
      status === 'loading' || status === 'error' ? status : 'unavailable';
    return Object.fromEntries(
      names.map((name) => [
        name,
        { ...context, status: phase, value: null, reason: phase },
      ]),
    );
  }
  const basis = currentBasis(state, now);
  const parts = Object.fromEntries(keys.map((k) => [k, []]));
  const operations = state.operations
    .filter((o) => o.date <= to)
    .sort(compareOperations);
  // Replay only native movements, so overflow of a RUB projection cannot
  // invalidate an independent stock or USD flow.
  const native = balances({
    ...state,
    operations: operations.map((o) => ({ ...o, rub: null, cashRub: null })),
  });
  const history = Object.create(null);
  for (const o of operations) {
    const sides = factSides(state, o).map((f) =>
      historicalSide(state, o, f, unit),
    );
    history[o.id] = sides;
    if (o.date < from) continue;
    const signs =
      o.type === 'adjustment'
        ? { adjustments: o.direction }
        : (flows[o.type] ?? {});
    for (const [key, sign] of Object.entries(signs)) {
      const side = o.type === 'repayment' ? sides[1] : sides[0];
      parts[key].push({ ...side, sign });
    }
  }
  function stock(items, amountOf) {
    return summarize(
      items.map((item) => {
        const amount = amountOf(item.id);
        const entry = { id: item.id, currency: item.currency, amount, sign: 1 };
        try {
          return {
            ...entry,
            value: convertMinor(amount, item.currency, unit, basis.rates),
          };
        } catch (error) {
          return {
            ...entry,
            value: null,
            reason: error instanceof RangeError ? 'overflow' : 'missing-quote',
          };
        }
      }),
      { ...context, basis },
    );
  }
  const assets = stock(state.accounts, (id) => native.accounts[id]);
  const liabilities = stock(state.debts, (id) => debtTotal(native.debts[id]));
  // R15 owns R. Convert each confirmed period independently with the same basis as assets.
  const remaining = new Map();
  const periods = [];
  for (const period of state.obligations ?? []) {
    if (!through || period.due > through) continue;
    const amount = obligationState({ ...state, operations }, period).remaining;
    if (!amount) continue;
    remaining.set(period.id, amount);
    periods.push({
      id: period.id,
      currency: state.debts.find((d) => d.id === period.debt)?.currency,
    });
  }
  const planned = through
    ? stock(periods, (id) => remaining.get(id))
    : {
        ...context,
        status: 'unavailable',
        value: null,
        reason: 'missing-horizon',
      };
  return {
    ...Object.fromEntries(
      keys.map((key) => [key, summarize(parts[key], context)]),
    ),
    assets,
    liabilities,
    planned,
    afterPayments: difference(assets, planned),
    netWorth: difference(assets, liabilities),
    history,
    native: { accounts: native.accounts, debts: native.debts },
    pending: state.pending?.length ?? 0,
  };
}

export function previewMetrics(before, after, options = {}) {
  const old = selectFinance(before, {
    ...options,
    unit: options.unit ?? 'RUB',
  });
  const next = selectFinance(after, {
    ...options,
    unit: options.unit ?? 'RUB',
  });
  return Object.fromEntries(
    keys.map((key) => [key, difference(next[key], old[key]).value]),
  );
}
