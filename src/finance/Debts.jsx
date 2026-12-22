import React, { useEffect, useRef, useState } from 'react';
import FinanceDialog from '../components/FinanceDialog';
import Input from '../components/Input';
import Select from '../components/Select';
import { add, balances, minor, revise, rub } from './core';
import { mutate } from './store';
import { today, colors, icons } from './accounts';
import { operationLabels } from './operation-labels';
import {
  debtTypes,
  debtTotal,
  debtAt,
  allocate,
  saveDebt,
  saveOpening,
  confirmObligation,
  obligationState,
  nearestObligation,
  nextDue,
  repay,
  cashQuote,
  archiveDebt,
  deleteDebt,
  reorderDebts,
  forecastInterest,
  minimum,
} from './debts.js';
const money = (n, c = 'RUB') =>
  new Intl.NumberFormat('ru-RU', { style: 'currency', currency: c }).format(
    n / 100,
  );
const field = (name, label, value = '', type = 'text', required = true) => (
  <label className="field" key={name}>
    {label}
    <Input name={name} defaultValue={value} type={type} required={required} />
  </label>
);
const pick = (name, label, value, options) => (
  <label className="field">
    {label}
    <Select name={name} aria-label={label} defaultValue={value}>
      {options.map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </Select>
  </label>
);
function DebtForm({ state, debt, onSubmit, onBack }) {
  const [type, T] = useState(debt?.type || 'card'),
    [mode, Mode] = useState(debt?.minimumMode || 'none');
  const used =
    debt &&
    (state.operations.some(
      (o) =>
        o.debt === debt.id &&
        (o.type !== 'debtOpening' ||
          o.amount ||
          o.openingInterest ||
          o.openingFees),
    ) ||
      (state.obligations || []).some((p) => p.debt === debt.id));
  return (
    <form
      className="panel form-panel"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(Object.fromEntries(new FormData(e.currentTarget)));
      }}
    >
      <h3>{debt ? 'Редактировать долг' : 'Добавить долг'}</h3>
      <div className="finance-fields">
        {field('name', 'Название', debt?.name)}
        <label className="field">
          Тип
          <Select
            name="type"
            aria-label="Тип долга"
            value={type}
            onChange={(e) => T(e.target.value)}
            disabled={!!used}
          >
            {Object.entries(debtTypes).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
          {used && <input type="hidden" name="type" value={type} />}
        </label>
        <label className="field">
          Валюта
          <Select
            name="currency"
            aria-label="Валюта"
            defaultValue={debt?.currency || 'RUB'}
            disabled={!!used}
          >
            {[
              ...new Set([
                'RUB',
                'USD',
                'EUR',
                ...(debt ? [debt.currency] : []),
              ]),
            ].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          {used && (
            <input type="hidden" name="currency" value={debt.currency} />
          )}
        </label>
        {!debt && (
          <>
            {field('balance', 'Основной долг', '0')}
            {field('openingInterest', 'Начальные проценты', '0')}
            {field('openingFees', 'Начальные комиссии', '0')}
            {field('date', 'Дата остатка', today(), 'date')}
          </>
        )}
        {field('rate', 'Ставка %', debt?.rate || '0')}
        {pick('ratePeriod', 'Период ставки', debt?.ratePeriod || 'year', [
          ['year', 'Годовая'],
          ['month', 'Месячная'],
        ])}
        <label className="field">
          Правило обязательного платежа
          <Select
            name="minimumMode"
            aria-label="Правило обязательного платежа"
            value={mode}
            onChange={(e) => Mode(e.target.value)}
          >
            <option value="none">Без регулярного платежа</option>
            <option value="fixed">Фиксированная сумма</option>
            <option value="percent">Процент от общей задолженности</option>
          </Select>
        </label>
        {mode !== 'none' ? (
          field('minimum', 'Размер платежа по правилу', debt?.minimum || '0')
        ) : (
          <input type="hidden" name="minimum" value="0" />
        )}
        {field('due', 'Ближайшая дата платежа', debt?.due || '', 'date', false)}
        {mode !== 'none' ? (
          field('paymentDay', 'День платежа', debt?.paymentDay || '1', 'number')
        ) : (
          <input
            type="hidden"
            name="paymentDay"
            value={debt?.paymentDay || '1'}
          />
        )}
        {type === 'card' &&
          field('limit', 'Кредитный лимит', String((debt?.limit || 0) / 100))}
        {pick(
          'color',
          'Цвет',
          debt?.color || colors[0],
          colors.map((c, i) => [
            c,
            ['Индиго', 'Голубой', 'Зелёный', 'Янтарный', 'Розовый', 'Серый'][i],
          ]),
        )}
        {pick(
          'icon',
          'Значок',
          debt?.icon || '💳',
          icons.map((c) => [c, c]),
        )}
        {field('note', 'Примечание', debt?.note || '', 'text', false)}
      </div>
      <p>
        Начальные проценты и комиссии уже входят в старый долг и не создают
        новые расходы. Платёж по правилу — расчётный; фактическое обязательство
        подтверждается по выписке.
      </p>
      <div className="form-actions">
        <button className="primary-btn">
          {debt ? 'Сохранить долг' : 'Создать долг'}
        </button>
        <button type="button" className="secondary-btn" onClick={onBack}>
          Отмена
        </button>
      </div>
    </form>
  );
}
function RepaymentForm({ state, debt, previous, onSubmit, onBack }) {
  const without = {
    ...state,
    operations: state.operations.filter((o) => o.id !== previous?.id),
  };
  const nearest = nearestObligation(without, debt.id),
    [date, D] = useState(previous?.date || today()),
    [amount, A] = useState(String((previous?.amount || 0) / 100)),
    [account, S] = useState(previous?.account || ''),
    [cash, C] = useState(String((previous?.cash || 0) / 100)),
    [principal, P] = useState(String((previous?.principal || 0) / 100)),
    [interest, I] = useState(String((previous?.interest || 0) / 100)),
    [fees, F] = useState(String((previous?.fees || 0) / 100)),
    [period, O] = useState(previous?.obligation || nearest?.id || ''),
    [hint, H] = useState('');
  const balance = debtAt(without, debt.id, date),
    source = state.accounts.find((a) => a.id === account);
  const distribute = (value) => {
    try {
      const split = allocate(minor(value), balance);
      A(value);
      P(String(split.principal / 100));
      I(String(split.interest / 100));
      F(String(split.fees / 100));
      if (source?.currency === debt.currency) C(value);
      H('');
    } catch (e) {
      H(e.message);
    }
  };
  const preview = (() => {
    try {
      const n = minor(amount),
        c = minor(cash),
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
      onSubmit={(e) => {
        e.preventDefault();
        const title = new FormData(e.currentTarget).get('title');
        onSubmit({
          account,
          date,
          amount,
          cash,
          principal,
          interest,
          fees,
          obligation: period,
          title,
        });
      }}
    >
      <h3>{previous ? 'Редактировать погашение' : 'Погасить долг'}</h3>
      <p>
        {debt.name} · {debt.currency}. Распределение: комиссии → проценты →
        основной долг. Новые начисления вносите отдельно.
      </p>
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
            value={date}
            required
            onChange={(e) => D(e.target.value)}
          />
        </label>
        <label className="field">
          Счёт списания
          <Select
            name="account"
            aria-label="Счёт списания"
            value={account}
            onChange={(e) => {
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
            value={amount}
            required
            onChange={(e) => {
              A(e.target.value);
              if (source?.currency === debt.currency) C(e.target.value);
            }}
          />
        </label>
        {[
          ['Основной долг', principal, P],
          ['Проценты', interest, I],
          ['Комиссии', fees, F],
          ['Списываемая сумма', cash, C],
        ].map(([label, value, set]) => (
          <label className="field" key={label}>
            {label}
            <Input
              required
              value={value}
              onChange={(e) => set(e.target.value)}
            />
          </label>
        ))}
        <label className="field">
          Обязательство по выписке
          <Select
            aria-label="Обязательство по выписке"
            value={period}
            onChange={(e) => O(e.target.value)}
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
      </div>
      <button
        type="button"
        className="secondary-btn"
        onClick={() => {
          try {
            C(String(cashQuote(state, debt.id, account, minor(amount)) / 100));
            H('');
          } catch (e) {
            H(e.message);
          }
        }}
      >
        Подставить списание по курсу
      </button>
      {preview}
      <p>
        Комиссия за банковский перевод — отдельный расход со счёта, она не
        уменьшает этот долг.
      </p>
      <div className="form-actions">
        <button className="primary-btn">Сохранить погашение</button>
        <button type="button" className="secondary-btn" onClick={onBack}>
          Отмена
        </button>
      </div>
    </form>
  );
}
export default function Debts({ state: s, onChange, onDialogChange }) {
  const [view, V] = useState(null),
    [error, E] = useState(''),
    [busy, B] = useState(false),
    [query, Q] = useState(''),
    [type, T] = useState(''),
    [status, S] = useState('active'),
    [sort, Sort] = useState('custom'),
    [drag, Drag] = useState(null),
    [menu, M] = useState(null);
  const saving = useRef(false),
    section = useRef(null),
    opener = useRef(null),
    menuRef = useRef(null),
    menuButton = useRef(null);
  const [menuAbove, MenuAbove] = useState(false);
  useEffect(() => {
    if (!menu) return;
    menuRef.current?.querySelector('button')?.focus({ preventScroll: true });
    const outside = (e) => {
      if (
        !menuRef.current?.contains(e.target) &&
        !menuButton.current?.contains(e.target)
      )
        M(null);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [menu]);
  const restoreFocus = () => {
    if (!opener.current) return null;
    const row = [
      ...(section.current?.querySelectorAll('[data-debt-id]') || []),
    ].find((row) => row.dataset.debtId === opener.current.id);
    return (
      row?.querySelector(
        opener.current.menu ? '.account-menu-trigger' : '.debt-row-open',
      ) ||
      section.current?.querySelector('.debt-row-open') ||
      section.current?.querySelector('input')
    );
  };
  useEffect(() => {
    onDialogChange?.(!!view);
    return () => onDialogChange?.(false);
  }, [!!view, onDialogChange]);
  const run = async (fn, notice) => {
    if (saving.current) return;
    saving.current = true;
    B(true);
    E('');
    try {
      const next = await mutate(fn);
      onChange(next);
      if (notice) V((v) => ({ ...v, screen: 'details', notice }));
      return next;
    } catch (e) {
      E(e.message);
      return null;
    } finally {
      saving.current = false;
      B(false);
    }
  };
  const close = () => {
    if (!saving.current) {
      V(null);
      E('');
    }
  };
  const back = () => {
    E('');
    V((v) => ({ ...v, screen: 'details', operation: undefined, notice: '' }));
  };
  const go = (id, screen = 'details', operation) => {
    if (!view && id)
      opener.current = {
        id,
        menu: document.activeElement?.classList.contains(
          'account-menu-trigger',
        ),
      };
    if (!view && !id) opener.current = null;
    M(null);
    E('');
    V({ id, screen, operation, notice: '' });
  };
  const hidden = !!s.preferences?.hideAmounts,
    show = (n, c) =>
      hidden ? '••••••' : n === null ? 'Нет расчёта' : money(n, c),
    b = balances(s),
    debt = s.debts.find((d) => d.id === view?.id),
    total = debt ? debtTotal(b.debts[debt.id]) : 0;
  let debts = s.debts.filter(
    (d) =>
      d.name.toLowerCase().includes(query.toLowerCase()) &&
      (!type || d.type === type) &&
      (status === 'archive'
        ? d.archived
        : !d.archived && (status !== 'paid' || !debtTotal(b.debts[d.id]))),
  );
  if (sort === 'name') debts.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === 'due')
    debts.sort((a, b) =>
      (nearestObligation(s, a.id)?.due || '9999').localeCompare(
        nearestObligation(s, b.id)?.due || '9999',
      ),
    );
  if (sort === 'balance')
    debts.sort((a, c) => {
      try {
        return (
          rub(debtTotal(b.debts[c.id]), c.currency, s) -
          rub(debtTotal(b.debts[a.id]), a.currency, s)
        );
      } catch {
        return 0;
      }
    });
  const actions = (d) => [
    ...(!d.archived
      ? [
          ['repay', 'Погасить'],
          ...(d.type === 'card'
            ? [
                ['purchase', 'Покупка'],
                ['creditRefund', 'Возврат'],
              ]
            : []),
          ['interest', 'Начислить проценты'],
          ['fees', 'Начислить комиссию'],
          ['statement', 'Подтвердить платёж по выписке'],
        ]
      : []),
    ['history', 'История'],
    ['edit', 'Редактировать'],
    ['opening', 'Исправить начальный остаток'],
    ['archive', d.archived ? 'Восстановить' : 'В архив'],
    ...(!s.operations.some(
      (o) =>
        o.debt === d.id &&
        (o.type !== 'debtOpening' ||
          o.amount ||
          o.openingInterest ||
          o.openingFees),
    ) && !(s.obligations || []).some((p) => p.debt === d.id)
      ? [['delete', 'Удалить']]
      : []),
  ];
  const action = async (d, key) => {
    menuButton.current?.focus({ preventScroll: true });
    M(null);
    if (key === 'archive') {
      await run(
        (x) => archiveDebt(x, d.id),
        view ? 'Статус долга обновлён' : null,
      );
      return;
    }
    if (key === 'delete') {
      if (window.confirm('Удалить неиспользованный долг?')) {
        const next = await run((x) => deleteDebt(x, d.id));
        if (next) close();
      }
      return;
    }
    go(d.id, key);
  };
  const detail = debt && (
    <div className="account-details">
      <div className="account-details-overview">
        <div className="account-details-primary">
          <div className="account-details-identity">
            <span
              className="account-icon"
              style={{ '--account-color': debt.color || colors[0] }}
            >
              {debt.icon || '💳'}
            </span>
            <div>
              <h3>{debt.name}</h3>
              <p>
                {debtTypes[debt.type]} · {debt.currency}
                {debt.archived ? ' · Архив' : ''}
              </p>
            </div>
          </div>
          <div className="account-details-balance">
            <small>Фактический долг</small>
            <strong>{show(total, debt.currency)}</strong>
            {debt.currency !== 'RUB' && (
              <small>
                ≈{' '}
                {(() => {
                  try {
                    return show(rub(total, debt.currency, s), 'RUB');
                  } catch {
                    return 'Нет курса';
                  }
                })()}
              </small>
            )}
            <span>
              Основной долг: {show(b.debts[debt.id].principal, debt.currency)}
            </span>
            <span>
              Начисленные проценты:{' '}
              {show(b.debts[debt.id].interest, debt.currency)}
            </span>
            <span>
              Начисленные комиссии: {show(b.debts[debt.id].fees, debt.currency)}
            </span>
          </div>
          {!debt.archived && (
            <div className="account-detail-actions">
              <button
                className="primary-btn"
                onClick={() => go(debt.id, 'repay')}
              >
                Погасить
              </button>
              {debt.type === 'card' && (
                <button
                  className="secondary-btn"
                  onClick={() => go(debt.id, 'purchase')}
                >
                  Покупка
                </button>
              )}
              <button
                className="secondary-btn"
                onClick={() => go(debt.id, 'statement')}
              >
                Подтвердить платёж
              </button>
            </div>
          )}
        </div>
        <section className="account-details-secondary">
          <h3>Условия и ближайший платёж</h3>
          <dl className="account-detail-facts">
            <div>
              <dt>Обязательство по выписке</dt>
              <dd>
                {(() => {
                  const p = nearestObligation(s, debt.id);
                  return p ? (
                    <>
                      {p.status} · до {p.due}
                      <br />
                      Осталось {show(p.remaining, debt.currency)}
                    </>
                  ) : (
                    'Нет открытых подтверждённых обязательств'
                  );
                })()}
              </dd>
            </div>
            <div>
              <dt>Правило обязательного платежа</dt>
              <dd>
                {debt.minimumMode === 'fixed'
                  ? `${show(minor(debt.minimum || '0'), debt.currency)} · расчётно`
                  : debt.minimumMode === 'percent'
                    ? `${debt.minimum}% от общего долга · расчётно`
                    : 'Без регулярного платежа'}
              </dd>
            </div>
            <div>
              <dt>Ставка</dt>
              <dd>
                {debt.rate || 0}% /{' '}
                {debt.ratePeriod === 'month' ? 'месяц' : 'год'}
              </dd>
            </div>
            {debt.type === 'card' && (
              <div>
                <dt>Лимит и расчётно доступно</dt>
                <dd>
                  {show(debt.limit || 0, debt.currency)} /{' '}
                  {show(Math.max(0, (debt.limit || 0) - total), debt.currency)}
                  {debt.limit && total > debt.limit ? (
                    <p>Превышение: {show(total - debt.limit, debt.currency)}</p>
                  ) : null}
                </dd>
              </div>
            )}
            <div>
              <dt>Примечание</dt>
              <dd>{debt.note || 'Не указано'}</dd>
            </div>
            <div>
              <dt>Прогноз процентов за условный месяц</dt>
              <dd>
                {show(forecastInterest(debt, b.debts[debt.id]), debt.currency)}.
                Не входит в фактический долг; льготный период пока не
                моделируется.
              </dd>
            </div>
          </dl>
        </section>
      </div>
      <section>
        <div className="account-section-heading">
          <h3>Последние операции</h3>
          <button className="text-btn" onClick={() => go(debt.id, 'history')}>
            Вся история
          </button>
        </div>
        <ul className="account-recent-list">
          {s.operations
            .filter((o) => o.debt === debt.id)
            .sort((a, b) => b.date.localeCompare(a.date) || b.order - a.order)
            .slice(0, 5)
            .map((o) => (
              <li key={o.id}>
                <div>
                  <strong>{o.title || operationLabels[o.type]}</strong>
                  <small>
                    {o.date} · {operationLabels[o.type]}
                  </small>
                  {o.type === 'repayment' && (
                    <small>
                      {s.accounts.find((a) => a.id === o.account)?.name} ·
                      списано{' '}
                      {show(
                        o.cash,
                        s.accounts.find((a) => a.id === o.account)?.currency,
                      )}
                    </small>
                  )}
                </div>
                <strong>
                  {hidden
                    ? '••••••'
                    : `${['repayment', 'creditRefund'].includes(o.type) ? '−' : '+'}${money(o.amount + (o.openingInterest || 0) + (o.openingFees || 0), debt.currency)}`}
                </strong>
              </li>
            ))}
        </ul>
      </section>
      <section>
        <h3>Подтверждённые обязательства</h3>
        {!(s.obligations || []).some((p) => p.debt === debt.id) && (
          <p className="small-note">
            Подтвердите сумму и дату платежа по выписке банка.
          </p>
        )}
        {(s.obligations || [])
          .filter((p) => p.debt === debt.id)
          .map((p) => {
            const v = obligationState(s, p);
            return (
              <div className="debt-period" key={p.id}>
                <span>
                  {p.start} — {p.due} · {v.status}
                  <br />
                  Сумма {show(p.amount, debt.currency)} · зачтено{' '}
                  {show(Math.min(v.paid, p.amount), debt.currency)} · осталось{' '}
                  {show(v.remaining, debt.currency)}
                </span>
                <button
                  className="text-btn"
                  onClick={() => go(debt.id, 'statement', p)}
                >
                  Изменить период
                </button>
                {!s.operations.some((o) => o.obligation === p.id) && (
                  <button
                    className="text-btn"
                    onClick={() =>
                      run(
                        (x) => ({
                          ...x,
                          obligations: x.obligations.filter(
                            (item) => item.id !== p.id,
                          ),
                        }),
                        'Период удалён',
                      )
                    }
                  >
                    Удалить период
                  </button>
                )}
              </div>
            );
          })}
      </section>
      <div className="account-management">
        {actions(debt)
          .filter(([a]) => !['repay', 'purchase', 'statement'].includes(a))
          .map(([key, label]) => (
            <button
              key={key}
              className="text-btn"
              onClick={() => action(debt, key)}
            >
              {label}
            </button>
          ))}
      </div>
    </div>
  );
  let content;
  if (view?.id && !debt)
    content = (
      <p role="status">Долг удалён. Закройте окно и выберите другой долг.</p>
    );
  else if (view?.screen === 'create' || view?.screen === 'edit')
    content = (
      <DebtForm
        key={view.screen + view.id}
        state={s}
        debt={debt}
        onBack={debt ? back : close}
        onSubmit={async (fields) => {
          const next = await run((x) => saveDebt(x, fields, debt?.id));
          if (next)
            V({
              id: debt?.id || next.debts.at(-1).id,
              screen: 'details',
              notice: 'Долг сохранён',
            });
        }}
      />
    );
  else if (debt && view.screen === 'repay')
    content = (
      <RepaymentForm
        key={view.operation?.id || 'new'}
        state={s}
        debt={debt}
        previous={view.operation}
        onBack={back}
        onSubmit={(fields) =>
          run(
            (x) => repay(x, debt.id, fields, view.operation?.id),
            'Погашение сохранено',
          )
        }
      />
    );
  else if (debt && view.screen === 'statement')
    content = (
      <form
        key={view.operation?.id || 'new-period'}
        className="panel form-panel"
        onSubmit={(e) => {
          e.preventDefault();
          const f = Object.fromEntries(new FormData(e.currentTarget));
          run(
            (x) => confirmObligation(x, debt.id, f, view.operation?.id),
            'Обязательство подтверждено',
          );
        }}
      >
        <h3>Подтвердить платёж по выписке</h3>
        <p>
          Расчётная подсказка по правилу:{' '}
          {show(minimum(debt, b.debts[debt.id]), debt.currency)}. Введите
          фактическую сумму из выписки. Подтверждённая сумма не меняется после
          новых покупок.
        </p>
        <div className="finance-fields">
          {field(
            'start',
            'Начало периода',
            view.operation?.start || today(),
            'date',
          )}
          {field(
            'due',
            'Дата платежа',
            view.operation?.due || nextDue(debt),
            'date',
          )}
          {field(
            'amount',
            'Сумма по выписке',
            String(
              (view.operation?.amount ?? minimum(debt, b.debts[debt.id])) / 100,
            ),
          )}
        </div>
        <button className="primary-btn">Подтвердить обязательство</button>
      </form>
    );
  else if (debt && view.screen === 'opening') {
    const op = s.operations.find(
      (o) => o.debt === debt.id && o.type === 'debtOpening',
    );
    content = (
      <form
        key={op?.id}
        className="panel form-panel"
        onSubmit={(e) => {
          e.preventDefault();
          const f = Object.fromEntries(new FormData(e.currentTarget));
          run(
            (x) => saveOpening(x, debt.id, f),
            'Начальное состояние исправлено',
          );
        }}
      >
        <h3>Исправить начальное состояние</h3>
        <p>
          Пересчитывается история. Начальные проценты и комиссии не создают
          новый расход.
        </p>
        <div className="finance-fields">
          {field('balance', 'Основной долг', String((op?.amount || 0) / 100))}
          {field(
            'openingInterest',
            'Начальные проценты',
            String((op?.openingInterest || 0) / 100),
          )}
          {field(
            'openingFees',
            'Начальные комиссии',
            String((op?.openingFees || 0) / 100),
          )}
          {field('date', 'Дата остатка', op?.date || today(), 'date')}
        </div>
        <button className="primary-btn">Исправить начальный долг</button>
      </form>
    );
  } else if (debt && view.screen === 'history')
    content = (
      <div className="panel table-panel">
        <h3>История долга</h3>
        <table>
          <thead>
            <tr>
              <th>Дата</th>
              <th>Описание</th>
              <th>Тип</th>
              <th>Сумма</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {s.operations
              .filter((o) => o.debt === debt.id)
              .sort((a, b) => b.date.localeCompare(a.date) || b.order - a.order)
              .map((o) => (
                <tr key={o.id}>
                  <td>{o.date}</td>
                  <td>{o.title}</td>
                  <td>{operationLabels[o.type]}</td>
                  <td>
                    {show(
                      o.amount +
                        (o.openingInterest || 0) +
                        (o.openingFees || 0),
                      debt.currency,
                    )}
                  </td>
                  <td>
                    <button
                      className="text-btn"
                      onClick={() =>
                        go(
                          debt.id,
                          o.type === 'repayment'
                            ? 'repay'
                            : o.type === 'debtOpening'
                              ? 'opening'
                              : o.type,
                          o,
                        )
                      }
                    >
                      Изменить
                    </button>
                    <button
                      className="text-btn"
                      onClick={() =>
                        run((x) => ({
                          ...x,
                          operations: x.operations.filter(
                            (item) => item.id !== o.id,
                          ),
                        }))
                      }
                    >
                      Удалить
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    );
  else if (
    debt &&
    ['purchase', 'creditRefund', 'interest', 'fees'].includes(view.screen)
  )
    content = (
      <form
        key={view.screen + view.operation?.id}
        className="panel form-panel"
        onSubmit={(e) => {
          e.preventDefault();
          const f = Object.fromEntries(new FormData(e.currentTarget));
          run((x) => {
            if (debt.archived && !view.operation) throw Error('Долг в архиве');
            const op = {
              type: view.screen,
              debt: debt.id,
              date: f.date,
              title: f.title,
              amount: minor(f.amount),
            };
            return view.operation
              ? revise(x, view.operation.id, op)
              : add(x, op);
          }, 'Операция сохранена');
        }}
      >
        <h3>{operationLabels[view.screen]}</h3>
        <p>
          Фактическая операция в валюте долга. Используется сохранённый курс на
          момент записи; для прошлой даты задайте соответствующий курс вручную.
        </p>
        <div className="finance-fields">
          {field('date', 'Дата', view.operation?.date || today(), 'date')}
          {field(
            'title',
            'Описание',
            view.operation?.title || operationLabels[view.screen],
          )}
          {field(
            'amount',
            'Сумма',
            String((view.operation?.amount || 0) / 100),
          )}
        </div>
        <button className="primary-btn">Сохранить операцию долга</button>
      </form>
    );
  else content = detail;
  return (
    <section
      ref={section}
      className="debts-section"
      aria-label="Управление долгами"
    >
      <div className="panel">
        <div className="panel-head">
          <h3>Долги и кредитки</h3>
          <button className="primary-btn" onClick={() => go(null, 'create')}>
            Добавить долг
          </button>
        </div>
        {error && !view && <p role="alert">{error}</p>}
        <div className="accounts-toolbar">
          <Input
            aria-label="Поиск долгов"
            placeholder="Найти долг"
            value={query}
            onChange={(e) => Q(e.target.value)}
          />
          <Select
            aria-label="Тип долгов"
            value={type}
            onChange={(e) => T(e.target.value)}
          >
            <option value="">Все типы</option>
            {Object.entries(debtTypes).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Состояние долгов"
            value={status}
            onChange={(e) => S(e.target.value)}
          >
            <option value="active">Активные</option>
            <option value="paid">Погашенные</option>
            <option value="archive">Архив</option>
          </Select>
          <Select
            aria-label="Порядок долгов"
            value={sort}
            onChange={(e) => Sort(e.target.value)}
          >
            <option value="custom">Мой порядок</option>
            <option value="name">Название</option>
            <option value="due">Ближайший платёж</option>
            <option value="balance">Остаток в RUB</option>
          </Select>
        </div>
      </div>
      {!debts.length && (
        <div className="panel">
          <p>
            Нет долгов по выбранным условиям. Добавьте кредитку, кредит или
            личный долг.
          </p>
        </div>
      )}
      <div className="accounts-list">
        {debts.map((d) => {
          const p = nearestObligation(s, d.id),
            total = debtTotal(b.debts[d.id]);
          return (
            <article
              className="account-row debt-row"
              key={d.id}
              data-debt-id={d.id}
              aria-label={`Долг ${d.name}`}
              onDragOver={(e) => {
                if (sort === 'custom') e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                const source = e.dataTransfer.getData('text/plain') || drag;
                if (source && sort === 'custom')
                  run((x) => reorderDebts(x, source, d.id));
                Drag(null);
              }}
            >
              <button
                type="button"
                className="text-btn drag-handle"
                draggable={sort === 'custom'}
                disabled={busy || sort !== 'custom'}
                aria-label={`Переместить долг ${d.name}`}
                onDragStart={(e) => {
                  Drag(d.id);
                  e.dataTransfer.setData('text/plain', d.id);
                }}
                onDragEnd={() => Drag(null)}
                onKeyDown={(e) => {
                  if (['ArrowUp', 'ArrowDown'].includes(e.key)) {
                    e.preventDefault();
                    const at = debts.findIndex((x) => x.id === d.id),
                      to = debts[at + (e.key === 'ArrowUp' ? -1 : 1)];
                    if (to) run((x) => reorderDebts(x, d.id, to.id));
                  }
                }}
              >
                ⠿
              </button>
              <button
                type="button"
                className="account-row-open debt-row-open"
                aria-label={`Открыть долг ${d.name}`}
                onClick={() => go(d.id)}
              >
                <span className="account-row-name">
                  <span
                    className="account-icon"
                    style={{ '--account-color': d.color || colors[0] }}
                  >
                    {d.icon || '💳'}
                  </span>
                  <strong>{d.name}</strong>
                </span>
                <span className="account-row-type">{debtTypes[d.type]}</span>
                <strong className="account-balance">
                  {show(total, d.currency)}
                </strong>
                <small>
                  {p ? (
                    <>
                      {show(p.remaining, d.currency)} · до {p.due}
                      <br />
                      {p.status}
                    </>
                  ) : d.minimumMode && d.minimumMode !== 'none' ? (
                    'Платёж не подтверждён'
                  ) : (
                    'Без графика'
                  )}
                </small>
              </button>
              <div className="account-menu-anchor">
                <button
                  className="text-btn account-menu-trigger"
                  aria-label={`Действия с долгом ${d.name}`}
                  aria-expanded={menu === d.id}
                  aria-haspopup="menu"
                  onClick={(e) => {
                    menuButton.current = e.currentTarget;
                    const rect = e.currentTarget.getBoundingClientRect();
                    MenuAbove(
                      window.innerHeight - rect.bottom < 440 &&
                        rect.top > window.innerHeight - rect.bottom,
                    );
                    M(menu === d.id ? null : d.id);
                  }}
                >
                  ⋯
                </button>
                {menu === d.id && (
                  <div
                    ref={menuRef}
                    className={`account-menu${menuAbove ? ' account-menu--above' : ''}`}
                    role="menu"
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        e.preventDefault();
                        e.stopPropagation();
                        M(null);
                        menuButton.current?.focus();
                      }
                      if (
                        ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)
                      ) {
                        e.preventDefault();
                        const items = [
                            ...menuRef.current.querySelectorAll(
                              'button:not(:disabled)',
                            ),
                          ],
                          index = items.indexOf(document.activeElement);
                        items[
                          e.key === 'Home'
                            ? 0
                            : e.key === 'End'
                              ? items.length - 1
                              : (index +
                                  (e.key === 'ArrowDown' ? 1 : -1) +
                                  items.length) %
                                items.length
                        ]?.focus();
                      }
                      if (e.key === 'Tab') {
                        M(null);
                        menuButton.current?.focus();
                      }
                    }}
                  >
                    {actions(d).map(([key, label]) => (
                      <button
                        role="menuitem"
                        key={key}
                        onClick={() => action(d, key)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
      {view && (
        <FinanceDialog
          title={
            view.screen === 'create'
              ? 'Новый долг'
              : `${debt?.name || 'Долг'} · ${debtTypes[debt?.type] || ''}`
          }
          busy={busy}
          returnFocus={restoreFocus}
          onClose={close}
          onBack={
            view.screen === 'details' || view.screen === 'create'
              ? undefined
              : back
          }
          viewKey={`${view.id}:${view.screen}:${view.operation?.id || ''}`}
        >
          <fieldset className="debt-dialog-fields" disabled={busy}>
            {error && (
              <p className="hint-box" role="alert">
                {error}
              </p>
            )}
            {view.notice && (
              <p className="hint-box" role="status">
                {view.notice}
              </p>
            )}
            {content || <p>Долг больше не существует</p>}
          </fieldset>
        </FinanceDialog>
      )}
    </section>
  );
}
