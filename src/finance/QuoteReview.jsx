import { proposal } from './rates.js';
import React, { useState } from 'react';
import { confirmHistory, previewQuote } from './confirmation.js';
import { factSides, historicalSide } from './valuation.js';

const sources = {
  'manual-historical': 'ручной ввод',
  manual: 'ручной справочник',
  direct: 'исходная сумма',
  legacy: 'старая запись, источник курса неизвестен',
};
const labels = {
  amount: 'Основная сумма',
  cash: 'Списание',
  received: 'Зачисление',
};
const money = (value, unit) =>
  (BigInt(value) / 100n).toString() +
  ',' +
  String(value % 100).padStart(2, '0') +
  ' ' +
  unit;

function Choice({ state, fact, selected, onChange }) {
  const [usd, U] = useState(''),
    [native, N] = useState('');
  const offered = proposal(state, fact);
  const manual = usd || native;
  const quote = manual
    ? {
        fact,
        source: 'manual-historical',
        date: fact.date,
        rates: { USD: usd, [fact.currency]: native, RUB: '1' },
      }
    : offered;
  let proof, error;
  try {
    proof = quote && previewQuote(quote);
  } catch (e) {
    error = e.message;
  }
  const field = (code, set, value) => (
    <label className="field">
      RUB за 1 {code}
      <input
        inputMode="decimal"
        value={value}
        onChange={(e) => {
          set(e.target.value.replace(',', '.'));
          onChange(null);
        }}
      />
    </label>
  );
  return (
    <fieldset data-valuation="">
      <legend>
        {labels[fact.side]} · {fact.date} · {money(fact.amount, fact.currency)}
      </legend>
      <div className="finance-fields">
        {field('USD', U, usd)}
        {fact.currency !== 'RUB' && field(fact.currency, N, native)}
      </div>
      {proof ? (
        <label>
          <input
            type="checkbox"
            checked={selected}
            onChange={(e) =>
              onChange(e.target.checked ? { ...quote, confirmed: true } : null)
            }
          />
          Подтверждаю{' '}
          {manual
            ? 'фактический курс (ручной ввод)'
            : 'предложение ' + (sources[quote.source] ?? quote.source)}{' '}
          от {quote.date}{' '}
          {quote.fetchedAt != null &&
            ' · получен ' +
              new Date(quote.fetchedAt).toLocaleString('ru-RU')}{' '}
          · 1 USD = {proof.rates.USD} RUB{' '}
          {fact.currency !== 'RUB' &&
            ' · 1 ' +
              fact.currency +
              ' = ' +
              proof.rates[fact.currency] +
              ' RUB'}{' '}
          → {money(proof.value, 'USD')}
        </label>
      ) : (
        <p role="status">
          {error || 'Нет оценки USD. Можно сохранить операцию без курса.'}
        </p>
      )}
    </fieldset>
  );
}

export function QuoteReview({ state, operations, choices, change, hidden }) {
  if (hidden) return null;
  return operations.map((o) => (
    <React.Fragment key={o.id}>
      {factSides(state, o).map((f) => {
        const result = historicalSide(state, o, f);
        const key = o.id + ':' + f.side;
        if (result.reason === 'missing-history')
          return (
            <div key={key}>
              <strong>{o.title}</strong>
              <Choice
                state={state}
                fact={f}
                selected={choices.has(key)}
                onChange={(quote) => {
                  const next = new Map(choices);
                  if (quote) next.set(key, quote);
                  else next.delete(key);
                  change(next);
                }}
              />
            </div>
          );
        if (result.reason)
          return (
            <p key={key}>
              {o.title} · {f.date} · {labels[f.side]} · Требуется сверка
            </p>
          );
        return (
          <p key={key}>
            {o.title} · {f.date} · {labels[f.side]} ·{' '}
            {money(result.value, 'USD')}{' '}
            {sources[result.source] ?? result.source} {result.proof?.date}
          </p>
        );
      })}
    </React.Fragment>
  ));
}

export function HistoryGroup({ state, apply }) {
  const [choices, C] = useState(new Map());
  const [source, S] = useState(state);
  if (source !== state) {
    S(state);
    C(new Map());
    return null;
  }
  if (state.preferences?.hideAmounts || !state.operations.length) return null;
  return (
    <section className="panel">
      <h3>Исторические оценки в USD</h3>
      <p>
        Выберите стороны операций и проверьте курс на каждую дату. Для ручного
        ввода укажите фактические курсы в рублях. Итоги с пропусками неполные.
      </p>
      <QuoteReview
        state={state}
        operations={state.operations}
        choices={choices}
        change={C}
      />
      <button
        type="button"
        className="secondary-btn"
        disabled={!choices.size}
        onClick={async () => {
          const selected = [...choices.values()];
          if (await apply((s) => confirmHistory(s, selected), source))
            C(new Map());
        }}
      >
        Подтвердить выбранные оценки ({choices.size})
      </button>
      <button
        type="button"
        className="secondary-btn"
        disabled={!choices.size}
        onClick={() => C(new Map())}
      >
        Отменить выбор
      </button>
    </section>
  );
}
