import React from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  CreditCard,
  History,
  Settings2,
  CheckCircle2,
} from 'lucide-react';
export function ActionIcon({ action }) {
  const Icon =
    {
      income: ArrowDownLeft,
      expense: ArrowUpRight,
      transfer: ArrowLeftRight,
      repayment: CreditCard,
      repay: CreditCard,
      purchase: CreditCard,
      history: History,
      check: CheckCircle2,
      statement: CheckCircle2,
    }[action] || Settings2;
  return <Icon size={16} aria-hidden="true" />;
}
export default function EntityContext({ entity, kind, type, value, label }) {
  if (!entity) return null;
  return (
    <header
      className="entity-context"
      aria-label={kind === 'debt' ? 'Выбранный долг' : 'Выбранный счёт'}
    >
      <span
        className="account-icon"
        style={{
          '--account-color': entity.color || 'var(--color-accent-indicator)',
        }}
        aria-hidden="true"
      >
        {entity.icon || (kind === 'debt' ? '💳' : '🏦')}
      </span>
      <div className="entity-context-name">
        <strong>{entity.name}</strong>
        <small>
          {type} · {entity.currency}
          {entity.archived ? ' · Архив' : ''}
        </small>
      </div>
      <div className="entity-context-value">
        <small>
          {kind === 'debt' ? 'Фактический долг' : 'Текущий остаток'}
        </small>
        <b>{value}</b>
      </div>
      <span className="entity-action-label">{label}</span>
    </header>
  );
}
