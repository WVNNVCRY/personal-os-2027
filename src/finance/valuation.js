import { operationCurrency, valuationAmount, validDate } from './core.js';
import { convertMinor } from './divide.js';

export function factSides(state, o) {
  const account = (id) => state.accounts.find((a) => a.id === id)?.currency;
  const side = (key, amount, currency, entity) => ({
    id: o.id,
    type: o.type,
    date: o.date,
    side: key,
    entity,
    amount,
    currency,
  });
  const sides = [
    side(
      'amount',
      valuationAmount(o),
      operationCurrency(state, o),
      o.debt ?? o.account,
    ),
  ];
  if (o.type === 'transfer')
    sides.push(side('received', o.received, account(o.to), o.to));
  if (o.type === 'repayment')
    sides.push(side('cash', o.cash, account(o.account), o.account));
  return sides;
}
const matches = (fact, binding) =>
  Object.keys(fact).every((key) => fact[key] === binding?.[key]);

// R20 supplies explicit confirmation. No lookup of today's prices here.
export function priceFact(fact, quote) {
  const evidence = { rule: 1, fact: { ...fact }, unit: 'USD' };
  if (fact.currency === 'USD' || fact.amount === 0)
    return { ...evidence, value: fact.amount, source: 'direct' };
  if (
    !quote?.confirmed ||
    !matches(fact, quote.fact) ||
    !quote.source?.trim() ||
    !validDate(quote.date)
  )
    return null;
  if (!quote.rates) return null;
  const rates = {
    [fact.currency]: quote.rates[fact.currency],
    USD: quote.rates.USD,
    RUB: '1',
  };
  return {
    ...evidence,
    value: convertMinor(fact.amount, fact.currency, 'USD', rates),
    source: quote.source,
    date: quote.date,
    asOf: quote.asOf ?? null,
    fetchedAt: quote.fetchedAt ?? null,
    rates,
  };
}

export function historicalSide(state, o, fact, unit = 'USD') {
  const cash = fact.side === 'cash';
  const saved =
    fact.side === 'received'
      ? null
      : unit === 'USD'
        ? cash
          ? o.cashUsd
          : o.usd
        : cash
          ? o.cashRub
          : o.rub;
  const proof = o.valuations?.[fact.side]?.[unit];
  const result = (value, source, reason = null) => ({
    ...fact,
    value,
    source,
    reason,
    unit,
    saved,
    proof,
  });
  if (fact.currency === unit || fact.amount === 0)
    return result(
      fact.amount,
      'direct',
      saved != null && saved !== fact.amount ? 'conflict' : null,
    );
  if (saved != null && (!Number.isSafeInteger(saved) || saved < 0))
    return result(null, null, 'unverified');
  if (o.valuationBindings && !matches(fact, o.valuationBindings[fact.side]))
    return result(null, null, 'obsolete');
  if (proof) {
    if (!matches(fact, proof.fact) || proof.unit !== unit || proof.rule !== 1)
      return result(null, null, 'obsolete');
    if (!proof.source || !validDate(proof.date) || !proof.rates)
      return result(null, null, 'unverified');
    let calculated;
    try {
      calculated = convertMinor(fact.amount, fact.currency, unit, proof.rates);
    } catch (error) {
      return result(
        null,
        null,
        error instanceof RangeError ? 'overflow' : 'unverified',
      );
    }
    if (calculated !== proof.value || (saved != null && saved !== calculated))
      return result(null, null, 'conflict');
    return result(calculated, proof.source);
  }
  if (
    saved != null &&
    (unit === 'RUB' || state.version === 2 || o.legacyValuation === true)
  )
    return result(saved, 'legacy');
  return result(null, null, saved == null ? 'missing-history' : 'unverified');
}

// Carry the original binding through edits, including legacy imports.
export function valuationBindings(state, o) {
  return Object.fromEntries(factSides(state, o).map((f) => [f.side, f]));
}
