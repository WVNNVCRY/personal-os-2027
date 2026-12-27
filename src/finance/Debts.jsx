import EntityContext, { ActionIcon } from './EntityContext.jsx';
import { ChevronRight } from 'lucide-react';
import { RepaymentForm } from './RepaymentForm.jsx';
import { HelpLink } from './FinanceHelp.jsx';
import { debtHelpTopics } from './guide';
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
  debtActions,
  debtActionReason,
  debtMovement,
  saveDebtOperation,
  openingPreview,
  deleteObligation,
  deleteDebtOperation,
  debtTotal,
  saveDebt,
  saveOpening,
  confirmObligation,
  obligationState,
  nearestObligation,
  nextDue,
  repay,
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
    <Input
      name={name}
      aria-label={label}
      decimal={
        [
          'balance',
          'openingInterest',
          'openingFees',
          'limit',
          'amount',
        ].includes(name)
          ? 'money'
          : name === 'rate'
            ? 'percent'
            : undefined
      }
      minValue={
        [
          'balance',
          'openingInterest',
          'openingFees',
          'limit',
          'rate',
          'amount',
        ].includes(name)
          ? 0
          : undefined
      }
      defaultValue={value}
      type={type}
      required={required}
      min={name === 'paymentDay' ? 1 : undefined}
      max={
        name === 'paymentDay'
          ? 31
          : name === 'date'
            ? value && value > today()
              ? value
              : today()
            : undefined
      }
    />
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
            {field('date', 'Дата остатка', today(), 'date')}
          </>
        )}
      </div>
      {!debt && (
        <details className="finance-disclosure">
          <summary>Уже начислены проценты или комиссии</summary>
          <p className="small-note">
            Если банк показывает общий долг, вычтите эти суммы из поля «Основной
            долг», чтобы не учесть их дважды.
          </p>
          <div className="finance-fields">
            {field('openingInterest', 'Начальные проценты', '0')}
            {field('openingFees', 'Начальные комиссии', '0')}
          </div>
        </details>
      )}
      <details className="finance-disclosure" open={debt ? true : undefined}>
        <summary>Условия: ставка, лимит и платёж</summary>
        <div className="finance-fields">
          {' '}
          {field(
            'rate',
            'Ставка %',
            String(debt?.rate || '0').replace('.', ','),
          )}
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
            <label className="field">
              {mode === 'percent'
                ? 'Платёж, % от задолженности'
                : 'Платёж, в валюте долга'}
              <Input
                name="minimum"
                aria-label="Размер платежа по правилу"
                defaultValue={String(debt?.minimum || '0').replace('.', ',')}
                required
                decimal={mode === 'percent' ? 'percent' : 'money'}
                minValue={0}
                maxValue={mode === 'percent' ? 100 : undefined}
              />
            </label>
          ) : (
            <input type="hidden" name="minimum" value="0" />
          )}
          {field(
            'due',
            'Ближайшая дата платежа',
            debt?.due || '',
            'date',
            false,
          )}
          {mode !== 'none' ? (
            field(
              'paymentDay',
              'День платежа',
              debt?.paymentDay || '1',
              'number',
            )
          ) : (
            <input
              type="hidden"
              name="paymentDay"
              value={debt?.paymentDay || '1'}
            />
          )}
          {type === 'card' &&
            field('limit', 'Кредитный лимит', String((debt?.limit || 0) / 100))}
        </div>
        <p className="small-note">
          Правило даёт подсказку. Фактический обязательный платёж подтверждается
          по выписке.
        </p>
      </details>
      <details className="finance-disclosure">
        <summary>Дополнительно: оформление и примечание</summary>
        <div className="finance-fields">
          {' '}
          {pick(
            'color',
            'Цвет',
            debt?.color || colors[0],
            colors.map((c, i) => [
              c,
              ['Индиго', 'Голубой', 'Зелёный', 'Янтарный', 'Розовый', 'Серый'][
                i
              ],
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
      </details>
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
export default function Debts({ state: s, onChange, onDialogChange }) {
  const [view, V] = useState(null),
    [error, E] = useState(''),
    [busy, B] = useState(false),
    [query, Q] = useState(''),
    [type, T] = useState(''),
    [status, S] = useState('active'),
    [sort, Sort] = useState('custom'),
    [drag, Drag] = useState(null),
    [menu, M] = useState(null),
    [preview, Preview] = useState(null),
    [previewError, PreviewError] = useState('');
  const baseline = useRef(null);
  useEffect(() => {
    if (!view) baseline.current = null;
    else baseline.current ??= s;
  }, [view, s]);
  const saving = useRef(false),
    section = useRef(null),
    opener = useRef(null),
    menuRef = useRef(null),
    menuButton = useRef(null);
  const [menuAbove, MenuAbove] = useState(false);
  useEffect(() => {
    if (!menu) return;
    menuRef.current
      ?.querySelector('button:not(:disabled)')
      ?.focus({ preventScroll: true });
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
      const next = await mutate(fn, baseline.current ?? s);
      baseline.current = next;
      onChange(next);
      if (notice) V((v) => ({ ...v, screen: 'details', notice }));
      return next;
    } catch (e) {
      if (e.code === 'stale_base' && e.current) {
        baseline.current = e.current;
        onChange(e.current);
      }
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
    V((v) => ({
      ...v,
      screen: v.screen === 'deleteOperation' ? 'history' : 'details',
      operation: undefined,
      notice: '',
    }));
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
    Preview(null);
    PreviewError('');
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
  const actions = (d) => debtActions(s, d);
  const reason = (d, key) => debtActionReason(s, d, key);
  const action = async (d, key) => {
    menuButton.current?.focus({ preventScroll: true });
    M(null);
    const unavailable = reason(d, key);
    if (unavailable) {
      E(unavailable);
      return;
    }
    if (
      key === 'archive' &&
      !d.archived &&
      (debtTotal(b.debts[d.id]) > 0 || nearestObligation(s, d.id))
    ) {
      go(d.id, 'archive');
      return;
    }
    if (key === 'archive') {
      await run(
        (x) => archiveDebt(x, d.id),
        view ? 'Статус долга обновлён' : null,
      );
      return;
    }
    if (key === 'delete') {
      go(d.id, 'delete');
      return;
    }
    go(d.id, key);
  };
  const detail = debt && (
    <div className="account-details entity-details debt-details">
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
            <div className="debt-component-grid">
              <span>
                Основной долг:{' '}
                <b>{show(b.debts[debt.id].principal, debt.currency)}</b>
              </span>
              <span>
                Начисленные проценты:{' '}
                <b>{show(b.debts[debt.id].interest, debt.currency)}</b>
              </span>
              <span>
                Начисленные комиссии:{' '}
                <b>{show(b.debts[debt.id].fees, debt.currency)}</b>
              </span>
            </div>
          </div>
          {!debt.archived && (
            <div className="account-detail-actions">
              <button
                className="primary-btn"
                disabled={busy || !!reason(debt, 'repay')}
                title={reason(debt, 'repay')}
                onClick={() => action(debt, 'repay')}
              >
                <ActionIcon action="repay" />
                Погасить
              </button>
              {debt.type === 'card' && (
                <button
                  className="secondary-btn"
                  disabled={busy || !!reason(debt, 'purchase')}
                  onClick={() => action(debt, 'purchase')}
                >
                  <ActionIcon action="purchase" />
                  Покупка по кредитке
                </button>
              )}
              <button
                className="secondary-btn"
                onClick={() => action(debt, 'statement')}
              >
                <ActionIcon action="statement" />
                Подтвердить платёж
              </button>
            </div>
          )}
          {!debt.archived && reason(debt, 'repay') && (
            <small className="account-action-unavailable">
              {reason(debt, 'repay')}
            </small>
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
                  {debt.limit ? (
                    <>
                      {show(debt.limit, debt.currency)} /{' '}
                      {show(Math.max(0, debt.limit - total), debt.currency)}
                      {total > debt.limit && (
                        <p>
                          Превышение: {show(total - debt.limit, debt.currency)}
                        </p>
                      )}
                    </>
                  ) : (
                    'Лимит не указан'
                  )}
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
            .filter((o) => o.debt === debt.id && debtMovement(o) !== null)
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
                    : `${debtMovement(o) < 0 ? '−' : debtMovement(o) > 0 ? '+' : ''}${money(Math.abs(debtMovement(o)), debt.currency)}`}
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
                <button
                  className="text-btn"
                  disabled={s.operations.some((o) => o.obligation === p.id)}
                  title={
                    s.operations.some((o) => o.obligation === p.id)
                      ? 'Сначала исправьте привязку погашений'
                      : ''
                  }
                  onClick={() => go(debt.id, 'deletePeriod', p)}
                >
                  Удалить период
                </button>
                {s.operations.some((o) => o.obligation === p.id) && (
                  <small className="account-action-unavailable">
                    Есть погашения — сначала исправьте их привязку
                  </small>
                )}
              </div>
            );
          })}
      </section>
      <div className="entity-management-heading">
        <h3>Управление долгом</h3>
        <span>Начисления, история и настройки</span>
      </div>
      <div className="account-management">
        {actions(debt)
          .filter(([a]) => !['repay', 'purchase', 'statement'].includes(a))
          .map(([key, label]) => (
            <button
              key={key}
              className={key === 'delete' ? 'text-btn danger-btn' : 'text-btn'}
              disabled={busy || !!reason(debt, key)}
              title={reason(debt, key)}
              onClick={() => action(debt, key)}
            >
              {label}
            </button>
          ))}
      </div>
      {!debt.archived &&
        reason(debt, 'creditRefund') &&
        debt.type === 'card' && (
          <small className="account-action-unavailable">
            {reason(debt, 'creditRefund')}. Положительный остаток кредитки пока
            не поддерживается.
          </small>
        )}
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
  else if (
    debt &&
    ['archive', 'delete', 'deletePeriod', 'deleteOperation'].includes(
      view.screen,
    )
  )
    content = (
      <div className="panel form-panel">
        <p>
          {view.screen === 'archive'
            ? `Убрать долг в архив? Задолженность ${show(total, debt.currency)} и оставшиеся обязательства по выпискам сохранятся в аналитике. Архив не означает погашение.`
            : view.screen === 'delete'
              ? 'Удалить неиспользованный долг? Счета и их остатки не изменятся.'
              : view.screen === 'deletePeriod'
                ? `Удалить период ${view.operation.start} — ${view.operation.due}? Он исчезнет из плановых обязательств, но фактические операции не изменятся.`
                : `Удалить операцию «${view.operation.title || operationLabels[view.operation.type]}» от ${view.operation.date}? Остатки, расходы, денежный поток и связанные обязательства будут пересчитаны. Если нарушится история, удаление будет отклонено.`}
        </p>
        <button
          className="primary-btn"
          onClick={async () => {
            const next = await run((x) =>
              view.screen === 'archive'
                ? archiveDebt(x, debt.id)
                : view.screen === 'delete'
                  ? deleteDebt(x, debt.id)
                  : view.screen === 'deletePeriod'
                    ? deleteObligation(x, debt.id, view.operation.id)
                    : deleteDebtOperation(x, debt.id, view.operation.id),
            );
            if (next) {
              if (view.screen === 'delete') close();
              else
                V((v) => ({
                  ...v,
                  screen:
                    view.screen === 'deleteOperation' ? 'history' : 'details',
                  operation: undefined,
                  notice:
                    view.screen === 'archive'
                      ? 'Статус долга обновлён'
                      : view.screen === 'deletePeriod'
                        ? 'Период удалён'
                        : 'Операция удалена',
                }));
            }
          }}
        >
          {view.screen === 'archive'
            ? 'Подтвердить архивирование долга'
            : view.screen === 'delete'
              ? 'Удалить долг'
              : view.screen === 'deletePeriod'
                ? 'Подтвердить удаление периода'
                : 'Подтвердить удаление операции'}
        </button>
        <button className="secondary-btn" onClick={back}>
          Отмена
        </button>
      </div>
    );
  else if (debt && view.screen === 'repay')
    content = (
      <RepaymentForm
        key={view.operation?.id || 'new'}
        state={s}
        debt={debt}
        previous={view.operation}
        helpTopic="debt-repay"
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
        onChange={(e) => {
          try {
            Preview(
              openingPreview(
                s,
                debt.id,
                Object.fromEntries(new FormData(e.currentTarget)),
              ),
            );
            PreviewError('');
          } catch (error) {
            Preview(null);
            PreviewError(error.message);
          }
        }}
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
        {preview && (
          <p className="hint-box">
            Предварительный текущий долг:{' '}
            {show(debtTotal(preview), debt.currency)} · основной{' '}
            {show(preview.principal, debt.currency)}, проценты{' '}
            {show(preview.interest, debt.currency)}, комиссии{' '}
            {show(preview.fees, debt.currency)}. Полная хронология проверяется
            при сохранении.
          </p>
        )}
        {previewError && <p className="hint-box">{previewError}</p>}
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
              <th>Изменение долга</th>
              <th>RUB на дату записи</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {s.operations
              .filter((o) => o.debt === debt.id && debtMovement(o) !== null)
              .sort((a, b) => b.date.localeCompare(a.date) || b.order - a.order)
              .map((o) => (
                <tr key={o.id}>
                  <td>{o.date}</td>
                  <td>{o.title}</td>
                  <td>{operationLabels[o.type]}</td>
                  <td>
                    {hidden
                      ? '••••••'
                      : `${debtMovement(o) < 0 ? '−' : debtMovement(o) > 0 ? '+' : ''}${money(Math.abs(debtMovement(o)), debt.currency)}`}
                    {o.type === 'repayment' && (
                      <small className="journal-counterparty">
                        Основной {show(o.principal, debt.currency)} · проценты{' '}
                        {show(o.interest, debt.currency)} · комиссии{' '}
                        {show(o.fees, debt.currency)}
                        <br />
                        {s.accounts.find((a) => a.id === o.account)?.name} ·
                        списано{' '}
                        {show(
                          o.cash,
                          s.accounts.find((a) => a.id === o.account)?.currency,
                        )}
                        <br />
                        Денежный поток:{' '}
                        {o.cashRub === null
                          ? 'Нужен исторический курс'
                          : show(-o.cashRub, 'RUB')}
                        <br />
                        {o.obligation
                          ? `Выписка: ${(s.obligations || []).find((p) => p.id === o.obligation)?.due || 'Период'}`
                          : 'Без привязки к выписке'}
                      </small>
                    )}
                  </td>
                  <td>
                    {o.rub === null
                      ? 'Нужен исторический курс'
                      : show(o.rub, 'RUB')}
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
                      onClick={() => go(debt.id, 'deleteOperation', o)}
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
          run(
            (x) =>
              saveDebtOperation(
                x,
                debt.id,
                { ...f, type: view.screen },
                view.operation?.id,
              ),
            'Операция сохранена',
          );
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
          <HelpLink topic="debts" />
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
        {!!debts.length && (
          <div
            className="account-list-heading debt-list-heading"
            aria-hidden="true"
          >
            <span>Долг</span>
            <span>Тип</span>
            <span>Задолженность</span>
            <span>Ближайший платёж</span>
            <span />
          </div>
        )}
        {debts.map((d) => {
          const p = nearestObligation(s, d.id),
            total = debtTotal(b.debts[d.id]);
          return (
            <article
              className={`account-row debt-row${drag === d.id ? ' is-dragging' : ''}`}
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
                className="account-row-open debt-row-open entity-row-open"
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
                  <span>
                    <strong>{d.name}</strong>
                    <span className="entity-currency">
                      {d.currency}
                      {d.archived ? ' · Архив' : ''}
                    </span>
                    <small className="account-mobile-type">
                      {debtTypes[d.type]}
                    </small>
                  </span>
                </span>
                <span className="account-row-type">{debtTypes[d.type]}</span>
                <strong className="account-balance">
                  {show(total, d.currency)}
                </strong>
                <small className="entity-payment-status">
                  {p ? (
                    <>
                      {show(p.remaining, d.currency)} · до {p.due}
                      <br /> {p.status}
                    </>
                  ) : !total ? (
                    d.type === 'card' ? (
                      'Нет задолженности'
                    ) : (
                      'Погашен'
                    )
                  ) : d.minimumMode && d.minimumMode !== 'none' ? (
                    'Платёж не подтверждён'
                  ) : (
                    'Без графика'
                  )}
                </small>
                <ChevronRight
                  className="entity-row-chevron"
                  size={16}
                  aria-hidden="true"
                />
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
                        disabled={busy || !!reason(d, key)}
                        title={reason(d, key)}
                        onClick={() => action(d, key)}
                      >
                        {label}
                        {reason(d, key) && (
                          <small className="account-action-unavailable">
                            {reason(d, key)}
                          </small>
                        )}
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
          className="entity-dialog"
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
          {debt && view.screen !== 'details' && (
            <EntityContext
              entity={debt}
              kind="debt"
              type={debtTypes[debt.type]}
              value={show(total, debt.currency)}
              label={
                {
                  repay: 'Погашение',
                  purchase: 'Покупка',
                  creditRefund: 'Возврат',
                  interest: 'Начисление процентов',
                  fees: 'Начисление комиссии',
                  statement: 'Платёж по выписке',
                  history: 'История',
                  edit: 'Настройки',
                  opening: 'Начальный долг',
                  archive: 'Архивирование',
                  delete: 'Удаление',
                  deleteOperation: 'Удаление операции',
                  deletePeriod: 'Удаление выписки',
                }[view.screen]
              }
            />
          )}
          <div className="entity-action-body" key={view.screen}>
            <fieldset className="debt-dialog-fields" disabled={busy}>
              {view.screen !== 'repay' && (
                <HelpLink
                  topic={
                    view.screen === 'statement' && view.operation
                      ? 'debt-period-edit'
                      : debtHelpTopics[view.screen] || 'debts'
                  }
                />
              )}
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
          </div>
        </FinanceDialog>
      )}
    </section>
  );
}
