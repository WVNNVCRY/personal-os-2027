import { CategorySelect } from './Categories.jsx';
import React, { useState } from 'react';
import Input from '../components/Input';
import Select from '../components/Select';
import { balances, minor } from './core';
import { today } from './accounts';
import {
  debtTotal,
  debtAt,
  allocate,
  nearestObligation,
  obligationState,
  cashQuote,
} from './debts';
import { HelpLink } from './FinanceHelp.jsx';
const money = (n, c = 'RUB') =>
  new Intl.NumberFormat('ru-RU', { style: 'currency', currency: c }).format(
    n / 100,
  );
const field = (name, label, value) => (
  <label className="field">
    {label}
    <Input name={name} defaultValue={value} required />
  </label>
);
export function RepaymentForm({
  state,
  debt,
  previous,
  accountId,
  helpTopic = 'repayment',
  onSubmit,
  onBack,
  onPreview,
  onInvalidate,
  review,
}) {
  const without = {
    ...state,
    operations: state.operations.filter((o) => o.id !== previous?.id),
  };
  const nearest = nearestObligation(without, debt.id),
    [date, D] = useState(previous?.date || today()),
    [amount, A] = useState(previous ? String(previous.amount / 100) : ''),
    [account, S] = useState(previous?.account || accountId || ''),
    [cash, C] = useState(String((previous?.cash || 0) / 100)),
    [principal, P] = useState(String((previous?.principal || 0) / 100)),
    [interest, I] = useState(String((previous?.interest || 0) / 100)),
    [fees, F] = useState(String((previous?.fees || 0) / 100)),
    [period, O] = useState(previous?.obligation || nearest?.id || ''),
    [hint, H] = useState(''),
    [category, Category] = useState(previous?.category || ''),
    [manual, Manual] = useState(!!previous),
    [customSplit, CustomSplit] = useState(!!previous),
    [more, More] = useState(!!previous);
  const balance = debtAt(without, debt.id, date),
    source = state.accounts.find((a) => a.id === account);
  const automaticCash =
    source?.currency === debt.currency &&
    (!previous || previous.cash === previous.amount);
  const distribute = (value) => {
    onInvalidate?.();
    A(value);
    CustomSplit(false);
    try {
      const split = allocate(minor(value), balance);
      A(value);
      P(String(split.principal / 100));
      I(String(split.interest / 100));
      F(String(split.fees / 100));
      if (source?.currency === debt.currency) C(value);
      H('');
    } catch (e) {
      // Keep transient input (for example 25,) quiet until blur/submit.
      H('');
    }
  };
  const showSplit = (value) => {
    try {
      return money(minor(value), debt.currency);
    } catch {
      return '—';
    }
  };
  const preview = (() => {
    try {
      const n = minor(amount),
        c = minor(automaticCash ? amount : cash),
        p = minor(principal),
        i = minor(interest),
        f = minor(fees);
      return (
        <div className="hint-box">
          <p>
            После платежа на выбранную дату: основной долг{' '}
            {money(balance.principal - p, debt.currency)}, проценты{' '}
            {money(balance.interest - i, debt.currency)}, комиссии{' '}
            {money(balance.fees - f, debt.currency)}.
          </p>
          {source && (
            <p>
              Остаток счёта:{' '}
              {money(
                balances({
                  ...without,
                  operations: without.operations.filter((o) => o.date <= date),
                }).accounts[account] - c,
                source.currency,
              )}
              . Спишется: {money(c, source.currency)}.
            </p>
          )}
          {period && (
            <p>
              Остаток обязательства:{' '}
              {money(
                Math.max(
                  0,
                  obligationState(
                    without,
                    state.obligations.find((o) => o.id === period),
                  ).remaining - n,
                ),
                debt.currency,
              )}
            </p>
          )}
        </div>
      );
    } catch {
      return null;
    }
  })();
  return (
    <form
      className="panel form-panel"
      onInput={(event) => {
        if (!event.target.closest('[data-valuation]')) onInvalidate?.();
      }}
      onChange={(event) => {
        if (!event.target.closest('[data-valuation]')) onInvalidate?.();
      }}
      onSubmit={(e) => {
        e.preventDefault();
        const title = new FormData(e.currentTarget).get('title');
        onSubmit({
          account,
          date,
          amount,
          cash: automaticCash ? amount : cash,
          principal,
          interest,
          fees,
          obligation: period,
          category,
          title,
        });
      }}
    >
      <h3>{previous ? 'Редактировать погашение' : 'Погасить долг'}</h3>
      <p>
        {debt.name} · {debt.currency}. Распределение: комиссии → проценты →
        основной долг. Новые начисления вносите отдельно.
      </p>
      <HelpLink topic={helpTopic} />
      {hint && <p role="status">{hint}</p>}
      <div className="account-detail-actions">
        <button
          type="button"
          className="secondary-btn"
          disabled={!nearest}
          onClick={() => {
            O(nearest.id);
            distribute(
              String(Math.min(nearest.remaining, debtTotal(balance)) / 100),
            );
          }}
        >
          Оставшийся обязательный платёж
        </button>
        <button
          type="button"
          className="secondary-btn"
          onClick={() => distribute(String(debtTotal(balance) / 100))}
        >
          Погасить весь долг
        </button>
        <button
          type="button"
          className="secondary-btn"
          onClick={() => distribute(amount)}
        >
          Распределить автоматически
        </button>
      </div>
      <div className="finance-fields">
        <label className="field">
          Дата
          <Input
            type="date"
            max={
              previous?.date && previous.date > today()
                ? previous.date
                : today()
            }
            value={date}
            required
            onChange={(e) => {
              D(e.target.value);
              if (!customSplit && amount) {
                try {
                  const split = allocate(
                    minor(amount),
                    debtAt(without, debt.id, e.target.value),
                  );
                  P(String(split.principal / 100));
                  I(String(split.interest / 100));
                  F(String(split.fees / 100));
                } catch {
                  H('Проверьте сумму на выбранную дату.');
                }
              }
            }}
          />
        </label>
        <label className="field">
          Счёт списания
          <Select
            disabled={!!accountId}
            name="account"
            aria-label="Счёт списания"
            value={account}
            onChange={(e) => {
              onInvalidate?.();
              S(e.target.value);
              if (
                state.accounts.find((a) => a.id === e.target.value)
                  ?.currency === debt.currency
              )
                C(amount);
            }}
            required
          >
            <option value="">Выберите счёт</option>
            {state.accounts
              .filter((a) => !a.archived || a.id === previous?.account)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} · {a.currency}
                </option>
              ))}
          </Select>
        </label>
        <label className="field">
          Сумма погашения, {debt.currency}
          <Input
            name="amount"
            aria-label={`Сумма погашения, ${debt.currency}`}
            decimal="money"
            minValue={0}
            value={amount}
            required
            onChange={(e) => {
              distribute(e.target.value);
            }}
          />
        </label>
        {source && !automaticCash && (
          <label className="field">
            Списываемая сумма, {source.currency}
            <Input
              name="cash"
              aria-label="Списываемая сумма"
              decimal="money"
              minValue={0}
              required
              value={cash}
              onChange={(e) => C(e.target.value)}
            />
          </label>
        )}
      </div>
      <p className="small-note">
        Распределение: комиссии {showSplit(fees)} → проценты{' '}
        {showSplit(interest)} → основной долг {showSplit(principal)}.
      </p>
      {period && (
        <p className="small-note">
          Платёж привязан к выписке с{' '}
          {state.obligations.find((o) => o.id === period)?.start}. Изменить
          привязку можно в «Дополнительно».
        </p>
      )}
      <details
        className="finance-disclosure"
        open={manual}
        onToggle={(e) => Manual(e.currentTarget.open)}
      >
        <summary>Уточнить распределение по выписке</summary>
        <div className="finance-fields">
          {[
            ['Основной долг', principal, P, 'principal'],
            ['Проценты', interest, I, 'interest'],
            ['Комиссии', fees, F, 'fees'],
          ].map(([label, value, set, name]) => (
            <label className="field" key={label}>
              {label}
              <Input
                name={name}
                aria-label={label}
                decimal="money"
                minValue={0}
                required
                value={value}
                onChange={(e) => {
                  CustomSplit(true);
                  set(e.target.value);
                }}
              />
            </label>
          ))}
        </div>
      </details>
      <details
        className="finance-disclosure"
        open={more}
        onToggle={(e) => More(e.currentTarget.open)}
      >
        <summary>Дополнительно</summary>
        <div className="finance-fields">
          <label className="field">
            Обязательство по выписке
            <Select
              aria-label="Обязательство по выписке"
              value={period}
              onChange={(e) => {
                onInvalidate?.();
                O(e.target.value);
              }}
            >
              <option value="">Без привязки / досрочное погашение</option>
              {(state.obligations || [])
                .filter((p) => p.debt === debt.id)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.start} — {p.due} · {money(p.amount, debt.currency)}
                  </option>
                ))}
            </Select>
          </label>
          {field('title', 'Описание', previous?.title || 'Погашение долга')}
          <CategorySelect
            state={state}
            value={category}
            onChange={(e) => {
              onInvalidate?.();
              Category(e.target.value);
            }}
          />
        </div>
      </details>
      {source && !automaticCash && (
        <button
          type="button"
          className="secondary-btn"
          onClick={() => {
            try {
              onInvalidate?.();
              C(
                String(cashQuote(state, debt.id, account, minor(amount)) / 100),
              );
              H('');
            } catch (e) {
              H(e.message);
            }
          }}
        >
          Подставить списание по курсу
        </button>
      )}
      {review || preview}
      <p>
        Комиссия за банковский перевод — отдельный расход со счёта, она не
        уменьшает этот долг.
      </p>
      <div className="form-actions operation-edit-actions">
        {onPreview && (
          <button
            type="button"
            className="secondary-btn"
            onClick={(e) =>
              onPreview({
                account,
                date,
                amount,
                cash: automaticCash ? amount : cash,
                principal,
                interest,
                fees,
                obligation: period,
                category,
                title: new FormData(e.currentTarget.form).get('title'),
              })
            }
          >
            Проверить пересчёт
          </button>
        )}
        <button className="primary-btn">Сохранить погашение</button>
        <button type="button" className="secondary-btn" onClick={onBack}>
          Отмена
        </button>
      </div>
    </form>
  );
}

export default function RepaymentEditor({
  state,
  previous,
  accountId,
  onSubmit,
  onBack,
  onPreview,
  onInvalidate,
  review,
}) {
  const [selected, setSelected] = useState(previous?.debt || '');
  const debt = state.debts.find((d) => d.id === selected);
  return (
    <div className="repayment-editor">
      <label className="field">
        Долг
        <Select
          aria-label="Долг"
          value={selected}
          onChange={(e) => {
            onInvalidate?.();
            setSelected(e.target.value);
          }}
        >
          <option value="">Выберите долг</option>
          {state.debts
            .filter(
              (d) =>
                d.id === previous?.debt ||
                (!d.archived && debtTotal(balances(state).debts[d.id]) > 0),
            )
            .map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} · {d.currency}
              </option>
            ))}
        </Select>
      </label>
      {debt ? (
        <RepaymentForm
          key={debt.id + (previous?.id || '')}
          state={state}
          debt={debt}
          previous={
            previous && previous.debt !== debt.id
              ? {
                  ...previous,
                  debt: debt.id,
                  amount: 0,
                  principal: 0,
                  interest: 0,
                  fees: 0,
                  cash: 0,
                  obligation: '',
                }
              : previous
          }
          accountId={accountId}
          onBack={onBack}
          onPreview={
            onPreview ? (fields) => onPreview(debt.id, fields) : undefined
          }
          onInvalidate={onInvalidate}
          review={review}
          onSubmit={(fields) => onSubmit(debt.id, fields)}
        />
      ) : (
        <p className="hint-box">
          Выберите долг для распределения платежа. Списание появится только
          после сохранения.
        </p>
      )}
    </div>
  );
}
