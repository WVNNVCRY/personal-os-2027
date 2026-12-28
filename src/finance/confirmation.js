import { convertMinor } from './divide.js';
import { validate } from './core.js';

import {
  factSides,
  historicalSide,
  priceFact,
  valuationBindings,
} from './valuation.js';

export function previewQuote(quote) {
  if (quote.date !== quote.fact.date) throw Error('Проверьте дату курса');
  // Simulate consent only on the preview copy.
  return priceFact(quote.fact, { ...quote, confirmed: true });
}

export function confirmHistory(state, choices) {
  if (!choices.length) throw Error('Выберите операции');
  const rows = new Map(state.operations.map((o) => [o.id, o]));
  for (const quote of choices) {
    const { id, side } = quote.fact;
    const row = rows.get(id);
    const fact = row && factSides(state, row).find((f) => f.side === side);
    if (
      !fact ||
      historicalSide(state, row, fact).reason !== 'missing-history' ||
      quote.confirmed !== true ||
      quote.date !== fact.date
    )
      throw Error('Оценка изменилась. Повторите проверку');
    if (
      quote.source !== 'manual-historical' &&
      (!Number.isFinite(quote.asOf) ||
        new Date(quote.asOf).toISOString().slice(0, 10) !== fact.date)
    )
      throw Error('Курс не относится к дате операции');
    const proof = priceFact(fact, quote);
    if (!proof) throw Error('Проверьте курс и данные операции');
    const updated = {
      ...row,
      valuationBindings: row.valuationBindings ?? valuationBindings(state, row),
      valuations: {
        ...row.valuations,
        [side]: { ...row.valuations?.[side], USD: proof },
      },
    };
    if (side !== 'received')
      updated[side === 'cash' ? 'cashUsd' : 'usd'] = proof.value;
    if (side !== 'received' && fact.currency !== 'RUB') {
      const field = side === 'cash' ? 'cashRub' : 'rub';
      if (row[field] === null) {
        updated[field] = convertMinor(
          fact.amount,
          fact.currency,
          'RUB',
          proof.rates,
        );
        updated[side === 'cash' ? 'cashRateToRub' : 'rateToRub'] =
          proof.rates[fact.currency];
      }
    }
    rows.set(id, updated);
  }
  return validate({ ...state, operations: [...rows.values()] });
}
