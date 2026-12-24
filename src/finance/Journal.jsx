import React, { useState } from 'react';
import Input from '../components/Input';
import Select from '../components/Select';
import { HelpLink } from './FinanceHelp.jsx';
import {
  queryJournal,
  emptyFilters,
  monthFilters,
  filterError,
} from './journal';
import { journalEntry } from './accounts';
import { operationLabels } from './operation-labels';
const money = (n, c = 'RUB') =>
  new Intl.NumberFormat('ru-RU', { style: 'currency', currency: c }).format(
    n / 100,
  );
export default function Journal({
  state,
  accountId,
  filters,
  setFilters,
  onEdit,
  onDelete,
  busy,
  hidden,
  notice,
}) {
  const [page, P] = useState(1),
    [detailed, Detailed] = useState(false);
  const thisMonth = monthFilters(),
    lastMonth = monthFilters(new Date(), -1);
  const period =
    filters.from === thisMonth.from && filters.to === thisMonth.to
      ? 'month'
      : filters.from === lastMonth.from && filters.to === lastMonth.to
        ? 'last'
        : !filters.from && !filters.to
          ? 'all'
          : 'custom';
  const results = queryJournal(state, filters, accountId),
    size = 50,
    pages = Math.max(1, Math.ceil(results.length / size)),
    current = Math.min(page, pages);
  const change = (key, value) => {
    P(1);
    setFilters({ ...filters, [key]: value });
  };
  const pick = (key, label, options, locked = false) => (
    <label className="field">
      {label}
      <Select
        aria-label={label}
        value={key === 'account' && accountId ? accountId : filters[key]}
        disabled={locked}
        onChange={(e) => change(key, e.target.value)}
      >
        <option value="">Все</option>
        {options.map(([value, name]) => (
          <option key={value} value={value}>
            {name}
          </option>
        ))}
      </Select>
    </label>
  );
  return (
    <section
      className="panel table-panel"
      id={accountId ? 'account-journal' : 'finance-journal'}
    >
      <h3>{accountId ? 'Операции счёта' : 'Единый журнал'}</h3>
      <HelpLink topic="journal" />
      {notice && (
        <p className="hint-box" role="status">
          {notice}
        </p>
      )}
      <div className="journal-quick-filters">
        <label className="field">
          Период
          <Select
            aria-label="Период журнала"
            value={period}
            onChange={(e) => {
              P(1);
              const dates =
                e.target.value === 'month'
                  ? thisMonth
                  : e.target.value === 'last'
                    ? lastMonth
                    : emptyFilters();
              if (e.target.value !== 'custom')
                setFilters({ ...filters, from: dates.from, to: dates.to });
            }}
          >
            <option value="month">Этот месяц</option>
            <option value="last">Прошлый месяц</option>
            <option value="all">Всё время</option>
            {period === 'custom' && <option value="custom">Свой период</option>}
          </Select>
        </label>
        <label className="field">
          Поиск
          <Input
            aria-label="Поиск по журналу"
            placeholder="Покупка, счёт или категория"
            value={filters.search}
            onChange={(e) => change('search', e.target.value)}
          />
        </label>
      </div>
      <details className="finance-disclosure">
        <summary>
          Фильтры
          {[
            filters.account,
            filters.debt,
            filters.type,
            filters.category,
            filters.currency,
          ].filter(Boolean).length
            ? ` · ${[filters.account, filters.debt, filters.type, filters.category, filters.currency].filter(Boolean).length}`
            : ''}
        </summary>
        <p className="small-note">
          Фильтры меняют список, а не остатки. Все условия применяются
          одновременно.
        </p>
        <div className="journal-filters">
          {pick(
            'account',
            'Счёт в журнале',
            state.accounts.map((a) => [
              a.id,
              `${a.name} · ${a.currency}${a.archived ? ' (архив)' : ''}`,
            ]),
            !!accountId,
          )}
          {pick(
            'debt',
            'Долг в журнале',
            state.debts.map((d) => [
              d.id,
              `${d.name} · ${d.currency}${d.archived ? ' (архив)' : ''}`,
            ]),
          )}
          {pick('type', 'Тип в журнале', Object.entries(operationLabels))}
          {pick('category', 'Категория в журнале', [
            ['__none', 'Без категории'],
            ...state.categories.map((c) => [
              c.id,
              c.name + (c.archived ? ' (архив)' : ''),
            ]),
          ])}
          {pick(
            'currency',
            'Валюта в журнале',
            [
              ...new Set(
                [...state.accounts, ...state.debts].map((x) => x.currency),
              ),
            ]
              .sort()
              .map((c) => [c, c]),
          )}
          <label className="field">
            С даты
            <Input
              type="date"
              aria-label="С даты"
              value={filters.from}
              onChange={(e) => change('from', e.target.value)}
            />
          </label>
          <label className="field">
            По дату
            <Input
              type="date"
              aria-label="По дату"
              value={filters.to}
              onChange={(e) => change('to', e.target.value)}
            />
          </label>
        </div>
        <div className="journal-search">
          <button
            className="secondary-btn"
            type="button"
            onClick={() => {
              P(1);
              setFilters(emptyFilters());
            }}
          >
            Сбросить фильтры
          </button>
        </div>
      </details>
      <label className="account-checkbox">
        <input
          type="checkbox"
          checked={detailed}
          onChange={(e) => Detailed(e.target.checked)}
        />{' '}
        Подробный вид: типы, курсы и распределение
      </label>
      {filterError(filters) && (
        <p role="alert" className="hint-box">
          {filterError(filters)}
        </p>
      )}
      <p aria-live="polite" className="small-note">
        Найдено: {results.length} · всего в журнале: {state.operations.length}
      </p>
      {!results.length && !filterError(filters) && (
        <p>Операций по выбранным условиям нет.</p>
      )}
      <table>
        <thead>
          <tr>
            <th>Дата</th>
            <th>Описание</th>
            <th hidden={!detailed}>Тип</th>
            <th>Категория</th>
            <th>Сумма и направление</th>
            <th hidden={!detailed}>RUB на дату записи</th>
            <th>Действия</th>
          </tr>
        </thead>
        <tbody>
          {results.slice((current - 1) * size, current * size).map((o) => {
            const entry = journalEntry(state, o, accountId || filters.account);
            return (
              <tr key={o.id}>
                <td>{o.date}</td>
                <td>{o.title}</td>
                <td hidden={!detailed}>{operationLabels[o.type]}</td>
                <td>
                  {state.categories.find((c) => c.id === o.category)?.name ||
                    (o.category ? 'Недоступная категория' : 'Без категории')}
                </td>
                <td>
                  {hidden
                    ? '••••••'
                    : `${entry.amount < 0 ? '−' : entry.amount > 0 ? '+' : ''}${money(Math.abs(entry.amount), entry.currency)}`}
                  <small className="journal-counterparty">
                    {entry.counterparty}
                  </small>
                  {o.type === 'transfer' && (
                    <small className="journal-counterparty">
                      Получено:{' '}
                      {hidden
                        ? '••••••'
                        : money(
                            o.received,
                            state.accounts.find((a) => a.id === o.to).currency,
                          )}
                    </small>
                  )}
                  {detailed && o.type === 'repayment' && (
                    <small className="journal-counterparty">
                      Списано{' '}
                      {hidden
                        ? '••••••'
                        : money(
                            o.cash,
                            state.accounts.find((a) => a.id === o.account)
                              .currency,
                          )}{' '}
                      · основной{' '}
                      {hidden
                        ? '••••••'
                        : money(
                            o.principal,
                            state.debts.find((d) => d.id === o.debt).currency,
                          )}
                      , проценты{' '}
                      {hidden
                        ? '••••••'
                        : money(
                            o.interest,
                            state.debts.find((d) => d.id === o.debt).currency,
                          )}
                      , комиссии{' '}
                      {hidden
                        ? '••••••'
                        : money(
                            o.fees,
                            state.debts.find((d) => d.id === o.debt).currency,
                          )}
                    </small>
                  )}
                </td>
                <td hidden={!detailed}>
                  {entry.rub === null
                    ? 'Нужен исторический курс'
                    : hidden
                      ? '••••••'
                      : money(entry.rub)}
                  {detailed && o.type === 'repayment' && (
                    <small className="journal-counterparty">
                      Денежный поток:{' '}
                      {o.cashRub === null
                        ? 'Нужен исторический курс'
                        : hidden
                          ? '••••••'
                          : money(-o.cashRub)}
                    </small>
                  )}
                </td>
                <td>
                  <button
                    className="text-btn"
                    disabled={busy}
                    onClick={(e) => onEdit(o, e.currentTarget)}
                  >
                    Изменить
                  </button>
                  <button
                    className="text-btn"
                    disabled={busy}
                    onClick={(e) => onDelete(o, e.currentTarget)}
                  >
                    Удалить
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {pages > 1 && (
        <div className="journal-pagination">
          <button
            className="secondary-btn"
            disabled={current === 1}
            onClick={() => P(current - 1)}
          >
            Предыдущая страница
          </button>
          <span>
            Страница {current} из {pages}
          </span>
          <button
            className="secondary-btn"
            disabled={current === pages}
            onClick={() => P(current + 1)}
          >
            Следующая страница
          </button>
        </div>
      )}
    </section>
  );
}
