import { HistoryGroup } from './QuoteReview.jsx';
import React, { useState, useRef } from 'react';
import Input from '../components/Input';
import Select from '../components/Select';
import { operationCurrency, valueHistorical, valuationAmount } from './core';
export default function HistoricalValuation({ state, apply }) {
  if (state.preferences?.hideAmounts) return null;
  return (
    <>
      <RubHistory state={state} apply={apply} />
      <HistoryGroup state={state} apply={apply} />
    </>
  );
}
function RubHistory({ state, apply }) {
  const [preview, Preview] = useState(null);
  const editing = useRef(null);
  const operations = state.operations.filter(
      (o) => o.rub === null || (o.type === 'repayment' && o.cashRub === null),
    ),
    [selected, S] = useState('');
  if (!operations.length) return null;
  const op = operations.find((o) => o.id === selected) || operations[0],
    currency = operationCurrency(state, op),
    cashCurrency = state.accounts.find((a) => a.id === op.account)?.currency;
  return (
    <section className="panel">
      <h3>Историческая оценка в RUB: требуется сверка</h3>
      <p>
        У {operations.length} операций нет исторического курса к RUB. Остатки в
        исходных валютах сохранены. Итоги доходов, расходов и денежного потока
        учитывают только оценённые записи; текущий курс не подставляется в
        прошлое.
      </p>
      <form
        key={op.id}
        onInput={(event) => {
          const values = Object.fromEntries(new FormData(event.currentTarget));
          try {
            const next = valueHistorical(
              state,
              op.id,
              values.rate,
              values.cashRate,
            );
            Preview(next.operations.find((o) => o.id === op.id));
          } catch {
            Preview(null);
          }
          editing.current ??= state;
        }}
        onSubmit={async (e) => {
          e.preventDefault();
          const f = Object.fromEntries(new FormData(e.currentTarget));
          if (
            await apply(
              (s) => valueHistorical(s, op.id, f.rate, f.cashRate),
              editing.current ?? state,
              (latest) => {
                editing.current = null;
                Preview(null);
                e.target.reset();
              },
            )
          )
            editing.current = null;
        }}
      >
        <div className="finance-fields">
          <label className="field">
            Операция
            <Select
              aria-label="Историческая операция"
              value={op.id}
              onChange={(e) => {
                editing.current = null;
                Preview(null);
                S(e.target.value);
              }}
            >
              {operations.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.date} · {o.title || o.type} · {valuationAmount(o) / 100}{' '}
                  {operationCurrency(state, o)}
                </option>
              ))}
            </Select>
          </label>
          <label className="field">
            RUB за 1 {currency} на дату операции
            <Input
              name="rate"
              decimal="rate"
              minValue={0}
              required
              readOnly={op.rub != null}
              defaultValue={
                op.rub != null
                  ? (op.rateToRub ?? '1')
                  : currency === 'RUB'
                    ? '1'
                    : ''
              }
            />
          </label>
          {op.type === 'repayment' &&
            op.cashRub == null &&
            (op.rub != null || cashCurrency !== currency) &&
            cashCurrency !== 'RUB' && (
              <label className="field">
                RUB за 1 {cashCurrency} при списании
                <Input name="cashRate" decimal="rate" minValue={0} required />
              </label>
            )}
        </div>
        {preview?.id === op.id && (
          <p role="status">
            Ручной ввод · {op.date} ·{' '}
            {op.rub == null && 'Сумма ' + preview.rub / 100 + ' RUB'}{' '}
            {op.type === 'repayment' &&
              op.cashRub == null &&
              'Списание ' + preview.cashRub / 100 + ' RUB'}
          </p>
        )}
        <button className="secondary-btn">Подтвердить исторический курс</button>
      </form>
    </section>
  );
}
