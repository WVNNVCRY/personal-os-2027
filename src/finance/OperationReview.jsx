import React from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { operationLabels } from './operation-labels';
const money = (n, currency = 'RUB') =>
  new Intl.NumberFormat('ru-RU', { style: 'currency', currency }).format(
    n / 100,
  );
export function OperationContext({ state, operation, hidden }) {
  if (!operation) return null;
  const account = state.accounts.find((a) => a.id === operation.account);
  const debt = state.debts.find((d) => d.id === operation.debt);
  const target = state.accounts.find((a) => a.id === operation.to);
  return (
    <header className="operation-context" aria-label="Исходная запись">
      <div>
        <small>Запись из журнала · {operation.date}</small>
        <strong>{operation.title}</strong>
        <span>
          {operationLabels[operation.type]} ·{' '}
          {[account?.name, target?.name, debt?.name]
            .filter(Boolean)
            .join(' → ')}
        </span>
      </div>
      <b>
        {hidden
          ? '••••••'
          : money(
              operation.amount * (operation.direction || 1),
              debt?.currency || account?.currency,
            )}
      </b>
    </header>
  );
}
export function OperationReview({ preview, stale, hidden }) {
  const fmt = (n, c) => {
    if (hidden) return '••••••';
    return n === null ? 'Требуется сверка' : money(n, c);
  };
  return (
    <aside
      className="operation-review"
      aria-label="Результат пересчёта"
      role={preview ? 'status' : undefined}
    >
      <div className="operation-review-heading">
        <CheckCircle2 size={16} aria-hidden="true" />
        <strong>
          {preview ? 'Предпросмотр без сохранения' : 'Результат пересчёта'}
        </strong>
      </div>
      {!preview ? (
        <p>
          {stale
            ? 'Данные изменились. Проверьте пересчёт ещё раз.'
            : 'Измените поля и нажмите «Проверить пересчёт». Здесь появятся будущие остатки.'}
        </p>
      ) : (
        <>
          <small className="operation-review-columns">
            Сейчас <ArrowRight size={13} aria-hidden="true" /> После сохранения
          </small>
          {preview.accounts.map((a) => (
            <div className="operation-review-row" key={a.id}>
              <span>{a.name}</span>
              <div>
                <span>{fmt(a.before, a.currency)}</span>
                <ArrowRight size={14} aria-hidden="true" />
                <b>{fmt(a.after, a.currency)}</b>
              </div>
            </div>
          ))}
          {preview.debts.map((d) => (
            <div className="operation-review-row" key={d.id}>
              <span>{d.name}</span>
              {[
                ['principal', 'Основной долг'],
                ['interest', 'Проценты'],
                ['fees', 'Комиссии'],
              ].map(([key, label]) => (
                <div key={key}>
                  <small>{label}</small>
                  <span>{fmt(d.before[key], d.currency)}</span>
                  <ArrowRight size={14} aria-hidden="true" />
                  <b>{fmt(d.after[key], d.currency)}</b>
                </div>
              ))}
            </div>
          ))}
          {!preview.accounts.length && !preview.debts.length && (
            <p>Остатки не изменятся.</p>
          )}
          <dl className="operation-review-metrics">
            {[
              ['income', 'Изменение доходов'],
              ['expense', 'Изменение расходов'],
              ['cashflow', 'Изменение денежного потока'],
            ].map(([key, label]) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd>{fmt(preview[key])}</dd>
              </div>
            ))}
          </dl>
          <p className="small-note">
            В базе пока ничего не изменено. При сохранении данные проверяются
            повторно.
          </p>
        </>
      )}
    </aside>
  );
}
