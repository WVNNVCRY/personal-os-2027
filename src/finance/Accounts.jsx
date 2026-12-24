import { HelpLink } from './FinanceHelp.jsx';
import React, { useEffect, useRef, useState, useId } from 'react';
import { ActionIcon } from './EntityContext.jsx';
import { MoreHorizontal, ChevronRight } from 'lucide-react';
import Input from '../components/Input';
import Select from '../components/Select';
import { balances, minor, revise, rub } from './core';
import { activeQuote, DAY, SOURCES } from './rates.js';
import {
  accountTypes,
  colors,
  icons,
  today,
  saveAccount,
  reorderAccounts,
  balanceAt,
  reconcile,
  reconciliationStatus,
  accountMovement,
  recentAccountOperations,
  accountActions,
  accountActionReason,
} from './accounts.js';
import { operationLabels } from './operation-labels.js';
const amount = (n, c) =>
  new Intl.NumberFormat('ru-RU', { style: 'currency', currency: c }).format(
    n / 100,
  );
export function AccountForm({ account, apply, close, state, onSaved }) {
  const [busy, B] = useState(false),
    [error, E] = useState(''),
    [name, Name] = useState(account?.name || '');
  const duplicate = state.accounts.some(
    (a) =>
      a.id !== account?.id &&
      a.name.trim().toLowerCase() === name.trim().toLowerCase(),
  );
  const used =
    account &&
    state.operations.some(
      (o) =>
        (o.account === account.id || o.to === account.id) &&
        (o.type !== 'opening' || o.amount),
    );
  return (
    <form
      id={account ? 'account-edit-form' : 'account-create-form'}
      className="panel form-panel"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const form = e.currentTarget,
          f = Object.fromEntries(new FormData(form));
        B(true);
        E('');
        if (!f.name.trim()) {
          E('Введите название счёта');
          B(false);
          return;
        }
        if (await apply((s) => saveAccount(s, f, account?.id))) {
          form.reset();
          if (!account) Name('');
          (onSaved || close)?.();
        }
        B(false);
      }}
    >
      <HelpLink topic={account ? 'edit' : 'start'} />
      <h3>{account ? 'Редактировать счёт' : 'Добавить счёт'}</h3>
      {error && <p role="alert">{error}</p>}
      <div className="finance-fields">
        <label className="field">
          Название
          <Input
            name="name"
            required
            maxLength={80}
            value={name}
            onChange={(e) => Name(e.target.value)}
          />
        </label>
        <label className="field">
          Валюта
          <Select
            name="currency"
            aria-label="Валюта"
            defaultValue={account?.currency || 'RUB'}
            disabled={!!used}
          >
            {[
              ...new Set([
                'RUB',
                'USD',
                'EUR',
                ...(account ? [account.currency] : []),
              ]),
            ].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          {used && (
            <>
              <input type="hidden" name="currency" value={account.currency} />
              <small>Валюта закреплена историей операций</small>
            </>
          )}
        </label>
        {!account && (
          <>
            <label className="field">
              Начальный остаток
              <Input name="balance" required defaultValue="0" decimal="money" />
            </label>
            <label className="field">
              Дата остатка
              <Input name="date" type="date" required defaultValue={today()} />
            </label>
          </>
        )}
      </div>
      {!account && (
        <p className="muted">
          Начальный остаток — деньги, которые уже есть на счёте. Это не доход.
        </p>
      )}
      {duplicate && (
        <p className="muted">
          Счёт с таким названием уже существует. Проверьте, не создаёте ли вы
          дубликат; сохранение разрешено.
        </p>
      )}
      <details className="finance-disclosure" open={account ? true : undefined}>
        <summary>Дополнительно: тип и оформление</summary>
        <div className="finance-fields">
          {' '}
          <label className="field">
            Тип счёта
            <Select
              name="type"
              aria-label="Тип счёта"
              defaultValue={account?.type || accountTypes[0]}
            >
              {accountTypes.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          </label>
          <label className="field">
            Цвет
            <Select
              name="color"
              aria-label="Цвет"
              defaultValue={account?.color || colors[0]}
            >
              {colors.map((c, i) => (
                <option value={c} key={c}>
                  {
                    [
                      'Индиго',
                      'Голубой',
                      'Зелёный',
                      'Янтарный',
                      'Розовый',
                      'Серый',
                    ][i]
                  }
                </option>
              ))}
            </Select>
          </label>
          <label className="field">
            Значок
            <Select
              name="icon"
              aria-label="Значок"
              defaultValue={account?.icon || icons[0]}
            >
              {icons.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </label>
          <label className="field">
            Примечание
            <Input name="note" defaultValue={account?.note} />
          </label>
        </div>{' '}
        <label className="account-checkbox">
          <input
            type="checkbox"
            name="allowNegative"
            defaultChecked={account ? account.allowNegative !== false : false}
          />{' '}
          Разрешить отрицательный баланс
        </label>
      </details>
      <div className="form-actions">
        <button className="primary-btn" disabled={busy}>
          {account ? 'Сохранить счёт' : 'Создать'}
        </button>
        {close && (
          <button type="button" className="secondary-btn" onClick={close}>
            Отмена
          </button>
        )}
      </div>
    </form>
  );
}

export default function Accounts({ state: s, apply, hidden, busy, onOpen }) {
  const [tab, Tab] = useState('active'),
    [currency, C] = useState(''),
    [type, T] = useState(''),
    [sort, Sort] = useState('custom'),
    [query, Q] = useState(''),
    [drag, D] = useState(null),
    [menu, Menu] = useState(null),
    [menuAbove, MenuAbove] = useState(false);
  const menuRef = useRef(null),
    triggerRef = useRef(null),
    menuId = useId();
  useEffect(() => {
    if (!menu) return;
    menuRef.current?.querySelector('button')?.focus({ preventScroll: true });
    const outside = (e) => {
      if (
        !menuRef.current?.contains(e.target) &&
        !triggerRef.current?.contains(e.target)
      )
        Menu(null);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [menu]);
  const b = balances(s);
  let accounts = s.accounts.filter(
    (a) =>
      !!a.archived === (tab === 'archive') &&
      (!currency || a.currency === currency) &&
      (!type || a.type === type) &&
      a.name.toLowerCase().includes(query.toLowerCase()),
  );
  if (sort === 'name') accounts.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === 'balance')
    accounts.sort((a, c) => {
      try {
        return (
          rub(b.accounts[c.id], c.currency, s) -
          rub(b.accounts[a.id], a.currency, s)
        );
      } catch {
        return 0;
      }
    });
  const move = (a, delta) => {
    const index = accounts.findIndex((item) => item.id === a.id),
      target = accounts[index + delta];
    if (target) apply((x) => reorderAccounts(x, a.id, target.id));
  };
  const choose = (a, action) => {
    triggerRef.current?.focus({ preventScroll: true });
    Menu(null);
    onOpen(a.id, action);
  };
  return (
    <section className="accounts-section" aria-label="Управление счетами">
      <div className="panel">
        <h3>Счета</h3>
        <div className="accounts-toolbar">
          <Input
            aria-label="Поиск счетов"
            placeholder="Найти счёт"
            value={query}
            onChange={(e) => Q(e.target.value)}
          />
          <Select
            aria-label="Статус счетов"
            value={tab}
            onChange={(e) => {
              Tab(e.target.value);
              Menu(null);
            }}
          >
            <option value="active">Активные</option>
            <option value="archive">Архив</option>
          </Select>
          <Select
            aria-label="Валюта счетов"
            value={currency}
            onChange={(e) => C(e.target.value)}
          >
            <option value="">Все валюты</option>
            {['RUB', 'USD', 'EUR'].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          <Select
            aria-label="Тип счетов"
            value={type}
            onChange={(e) => T(e.target.value)}
          >
            <option value="">Все типы</option>
            {accountTypes.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
          <Select
            aria-label="Порядок счетов"
            value={sort}
            onChange={(e) => Sort(e.target.value)}
          >
            <option value="custom">Мой порядок</option>
            <option value="name">По названию</option>
            <option value="balance">По остатку в RUB</option>
          </Select>
        </div>
      </div>
      {!accounts.length && (
        <div className="panel">
          <p>
            {s.accounts.length
              ? 'Нет счетов по выбранным условиям'
              : 'Создайте первый счёт в форме «Добавить счёт»'}
          </p>
          {!s.accounts.length && (
            <button
              className="primary-btn"
              onClick={() =>
                document
                  .querySelector('#account-create-form input[name="name"]')
                  ?.focus()
              }
            >
              Добавить первый счёт
            </button>
          )}
        </div>
      )}
      {!!accounts.length && (
        <div className="accounts-list">
          <div className="account-list-heading" aria-hidden="true">
            <span>Счёт</span>
            <span>Тип</span>
            <span>Остаток</span>
            <span />
          </div>
          {accounts.map((a) => (
            <article
              key={a.id}
              className={`account-row${drag === a.id ? ' is-dragging' : ''}`}
              aria-label={`Счёт ${a.name}`}
              style={{ '--account-color': a.color || colors[0] }}
              onDragOver={(e) => {
                if (sort === 'custom' && !busy) {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                const source = e.dataTransfer.getData('text/plain') || drag;
                if (source && sort === 'custom' && !busy)
                  apply((x) => reorderAccounts(x, source, a.id));
                D(null);
              }}
            >
              <button
                className="text-btn drag-handle"
                type="button"
                disabled={busy || sort !== 'custom'}
                draggable={sort === 'custom' && !busy}
                aria-label={`Переместить ${a.name}`}
                title={
                  sort === 'custom'
                    ? 'Перетащите или используйте стрелки вверх/вниз'
                    : 'Выберите «Мой порядок» для перемещения'
                }
                onDragStart={(e) => {
                  Menu(null);
                  D(a.id);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', a.id);
                }}
                onDragEnd={() => D(null)}
                onKeyDown={(e) => {
                  if (
                    sort === 'custom' &&
                    ['ArrowUp', 'ArrowDown'].includes(e.key)
                  ) {
                    e.preventDefault();
                    move(a, e.key === 'ArrowUp' ? -1 : 1);
                  }
                }}
              >
                ⠿
              </button>
              <button
                type="button"
                className="account-row-open entity-row-open"
                aria-label={`Открыть счёт ${a.name}`}
                onClick={() => {
                  Menu(null);
                  onOpen(a.id, 'details');
                }}
              >
                <span className="account-row-name">
                  <span className="account-icon" aria-hidden="true">
                    {a.icon || icons[0]}
                  </span>
                  <span>
                    <strong>{a.name}</strong>
                    <span className="entity-currency">{a.currency}</span>
                    <small className="account-mobile-type">
                      {a.type}
                      {a.archived ? ' · Архив' : ''}
                    </small>
                  </span>
                </span>
                <span className="account-row-type">
                  {a.type}
                  {a.archived ? ' · Архив' : ''}
                </span>
                <strong className="account-balance">
                  {hidden ? '••••••' : amount(b.accounts[a.id], a.currency)}
                </strong>
                <ChevronRight
                  className="entity-row-chevron"
                  size={16}
                  aria-hidden="true"
                />
              </button>
              <div className="account-menu-anchor">
                <button
                  type="button"
                  className="text-btn account-menu-trigger"
                  aria-label={`Действия со счётом ${a.name}`}
                  aria-haspopup="menu"
                  aria-expanded={menu === a.id}
                  aria-controls={menu === a.id ? menuId : undefined}
                  onClick={(e) => {
                    triggerRef.current = e.currentTarget;
                    const rect = e.currentTarget.getBoundingClientRect();
                    MenuAbove(
                      window.innerHeight - rect.bottom < 440 &&
                        rect.top > window.innerHeight - rect.bottom,
                    );
                    Menu(menu === a.id ? null : a.id);
                  }}
                >
                  <MoreHorizontal size={20} />
                </button>
                {menu === a.id && (
                  <div
                    ref={menuRef}
                    id={menuId}
                    className={`account-menu${menuAbove ? ' account-menu--above' : ''}`}
                    role="menu"
                    aria-label={`Действия: ${a.name}`}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        e.preventDefault();
                        e.stopPropagation();
                        Menu(null);
                        triggerRef.current?.focus();
                      }
                      if (
                        ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)
                      ) {
                        e.preventDefault();
                        const buttons = [
                            ...menuRef.current.querySelectorAll(
                              'button:not(:disabled)',
                            ),
                          ],
                          index = buttons.indexOf(document.activeElement);
                        buttons[
                          e.key === 'Home'
                            ? 0
                            : e.key === 'End'
                              ? buttons.length - 1
                              : (index +
                                  (e.key === 'ArrowDown' ? 1 : -1) +
                                  buttons.length) %
                                buttons.length
                        ]?.focus();
                      }
                      if (e.key === 'Tab') {
                        Menu(null);
                        triggerRef.current?.focus({ preventScroll: true });
                      }
                    }}
                  >
                    {accountActions(s, a).map(([action, label]) => (
                      <button
                        type="button"
                        role="menuitem"
                        key={action}
                        disabled={busy || !!accountActionReason(s, a, action)}
                        title={accountActionReason(s, a, action)}
                        onClick={() => choose(a, action)}
                      >
                        {label}
                        {accountActionReason(s, a, action) && (
                          <small className="account-action-unavailable">
                            {accountActionReason(s, a, action)}
                          </small>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function AccountDetails({
  state: s,
  accountId,
  hidden,
  busy,
  onAction,
  notice,
}) {
  const a = s.accounts.find((item) => item.id === accountId),
    b = balances(s),
    show = (n, c) => (hidden ? '••••••' : amount(n, c)),
    quote = activeQuote(s);
  const stale =
    quote &&
    quote.source !== 'manual' &&
    Date.now() >= (quote.nextUpdateAt || quote.fetchedAt + DAY);
  let equivalent;
  try {
    equivalent = show(rub(b.accounts[a.id], a.currency, s), 'RUB');
  } catch {
    equivalent = 'Нет курса';
  }
  const last = (s.reconciliations || [])
    .filter((r) => r.account === a.id)
    .at(-1);
  const recent = recentAccountOperations(s, a.id);
  const source =
    SOURCES.find((item) => item.id === quote?.source)?.name ||
    (quote?.source === 'manual' ? 'Ручной курс' : 'Сохранённый курс');
  return (
    <div className="account-details entity-details">
      {notice && (
        <p className="hint-box" role="status">
          {notice}
        </p>
      )}
      <div className="account-details-overview">
        <div className="account-details-primary">
          <div
            className="account-details-identity"
            style={{ '--account-color': a.color || colors[0] }}
          >
            <span className="account-icon" aria-hidden="true">
              {a.icon || icons[0]}
            </span>
            <div>
              <h3>{a.name}</h3>
              <p>
                {a.type} · {a.currency}
                {a.archived ? ' · Архив' : ''}
              </p>
            </div>
          </div>
          <div className="account-details-balance">
            <small>Текущий остаток</small>
            <strong>{show(b.accounts[a.id], a.currency)}</strong>
            {a.currency !== 'RUB' && (
              <>
                <span>≈ {equivalent}</span>
                <small>
                  {source}
                  {quote?.asOf || quote?.fetchedAt
                    ? ` · ${new Date(quote.asOf || quote.fetchedAt).toLocaleString('ru-RU')}`
                    : ''}
                  {stale ? ' · Курс устарел' : ''}
                </small>
              </>
            )}
          </div>
          {!a.archived && (
            <div className="account-detail-actions">
              {accountActions(s, a)
                .filter(([action]) =>
                  ['income', 'expense', 'transfer', 'repayment'].includes(
                    action,
                  ),
                )
                .map(([action, label]) => (
                  <button
                    key={action}
                    type="button"
                    className={
                      action === 'expense' ? 'primary-btn' : 'secondary-btn'
                    }
                    disabled={busy || !!accountActionReason(s, a, action)}
                    title={accountActionReason(s, a, action)}
                    onClick={() => onAction(action)}
                  >
                    <ActionIcon action={action} />
                    {label}
                  </button>
                ))}
            </div>
          )}
          {!a.archived &&
            ['transfer', 'repayment'].map(
              (action) =>
                accountActionReason(s, a, action) && (
                  <small className="account-action-unavailable" key={action}>
                    {accountActionReason(s, a, action)}
                  </small>
                ),
            )}
          <HelpLink topic="accounts" />
        </div>
        <section
          className="account-details-secondary"
          aria-label="Сведения о счёте"
        >
          <h3>Сведения о счёте</h3>
          <dl className="account-detail-facts">
            <div>
              <dt>Примечание</dt>
              <dd>{a.note || 'Не указано'}</dd>
            </div>
            <div>
              <dt>Отрицательный баланс</dt>
              <dd>{a.allowNegative === false ? 'Запрещён' : 'Разрешён'}</dd>
            </div>
            <div>
              <dt>Последняя сверка</dt>
              <dd>
                {last ? (
                  <>
                    {reconciliationStatus(s, last)} · {last.date}
                    <br />
                    Подтверждённый остаток: {show(last.actual, a.currency)}
                  </>
                ) : (
                  'Счёт ещё не сверялся'
                )}
              </dd>
            </div>
          </dl>{' '}
        </section>
      </div>
      <section aria-label="Последние операции">
        <div className="account-section-heading">
          <h3>Последние операции</h3>
          <button className="text-btn" onClick={() => onAction('history')}>
            Вся история
          </button>
        </div>
        {!recent.length && <p className="muted">Операций пока нет</p>}
        <ul className="account-recent-list">
          {recent.map((o) => {
            const delta = accountMovement(o, a.id);
            return (
              <li key={o.id}>
                <div>
                  <strong>{o.title || operationLabels[o.type]}</strong>
                  <small>
                    {o.date} · {operationLabels[o.type]}
                  </small>
                </div>
                <strong
                  className={
                    hidden
                      ? ''
                      : delta < 0
                        ? 'amount-negative'
                        : delta > 0
                          ? 'amount-positive'
                          : ''
                  }
                >
                  {hidden
                    ? '••••••'
                    : `${delta < 0 ? '−' : delta > 0 ? '+' : ''}${amount(Math.abs(delta), a.currency)}`}
                </strong>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="entity-management-heading">
        <h3>Управление счётом</h3>
        <span>Настройки и исправления</span>
      </div>
      <div className="account-management">
        {accountActions(s, a)
          .filter(
            ([action]) =>
              ![
                'income',
                'expense',
                'transfer',
                'repayment',
                'history',
              ].includes(action),
          )
          .map(([action, label]) => (
            <button
              key={action}
              type="button"
              className={
                action === 'delete' ? 'text-btn danger-btn' : 'text-btn'
              }
              disabled={busy || !!accountActionReason(s, a, action)}
              title={accountActionReason(s, a, action)}
              onClick={() => onAction(action)}
            >
              {label}
            </button>
          ))}
      </div>
    </div>
  );
}

export function AccountMaintenance({
  screen,
  accountId,
  state: s,
  apply,
  hidden,
  busy,
  onBack,
  onSaved,
  onAction,
}) {
  const [date, DateSet] = useState(today()),
    [actual, A] = useState(''),
    [openingPreview, OP] = useState(null);
  const opening = accountId,
    checking = accountId,
    b = balances(s),
    show = (n, c) => (hidden ? '••••••' : amount(n, c));
  if (screen === 'edit')
    return (
      <AccountForm
        key={accountId}
        state={s}
        account={s.accounts.find((a) => a.id === accountId)}
        apply={apply}
        close={onBack}
        onSaved={() => onSaved('Данные счёта сохранены')}
      />
    );
  if (screen === 'opening')
    return (
      <form
        id="account-opening-form"
        onChange={(e) => {
          try {
            const f = Object.fromEntries(new FormData(e.currentTarget)),
              old = s.operations.find(
                (o) => o.type === 'opening' && o.account === opening,
              );
            OP(
              b.accounts[opening] -
                old.amount * (old.direction ?? 1) +
                minor(f.balance),
            );
          } catch {
            OP(null);
          }
        }}
        className="panel form-panel"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = Object.fromEntries(new FormData(e.currentTarget));
          if (
            await apply((x) => {
              const op = x.operations.find(
                (o) => o.type === 'opening' && o.account === opening,
              );
              if (!op) throw Error('Начальная операция не найдена');
              return revise(x, op.id, {
                amount: Math.abs(minor(f.balance)),
                direction: minor(f.balance) < 0 ? -1 : 1,
                date: f.date,
              });
            })
          )
            onSaved('Начальный остаток исправлен');
        }}
      >
        <HelpLink topic="opening" />
        <h3>Исправить начальный остаток</h3>
        <p>
          Это изменение истории, не новый доход. Последующие остатки будут
          пересчитаны.
        </p>
        <div className="finance-fields">
          <label className="field">
            Новый начальный остаток
            <Input
              name="balance"
              decimal="money"
              required
              defaultValue={
                ((s.operations.find(
                  (o) => o.type === 'opening' && o.account === opening,
                )?.amount || 0) *
                  (s.operations.find(
                    (o) => o.type === 'opening' && o.account === opening,
                  )?.direction ?? 1)) /
                100
              }
            />
          </label>
          <label className="field">
            Дата остатка
            <Input
              name="date"
              type="date"
              required
              defaultValue={
                s.operations.find(
                  (o) => o.type === 'opening' && o.account === opening,
                )?.date || today()
              }
            />
          </label>
        </div>
        <p>
          Остаток после изменения:{' '}
          {show(
            openingPreview ?? b.accounts[opening],
            s.accounts.find((a) => a.id === opening).currency,
          )}
        </p>
        <div className="form-actions">
          <button className="primary-btn" disabled={busy}>
            Исправить остаток
          </button>
          <button
            type="button"
            className="secondary-btn"
            disabled={busy}
            onClick={onBack}
          >
            Отмена
          </button>
        </div>
      </form>
    );
  return (
    <form
      id="account-reconcile-form"
      className="panel form-panel"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.currentTarget)),
          correct = e.nativeEvent.submitter?.value === 'correct';
        if (
          await apply((x) =>
            reconcile(x, checking, date, actual, f.reason, correct),
          )
        )
          onSaved('Остаток сверен');
      }}
    >
      <HelpLink topic="check" />
      <h3>
        Сверить остаток: {s.accounts.find((a) => a.id === checking)?.name}
      </h3>
      <p>
        Введите проведённый остаток без кредитного лимита. Незавершённые
        списания могут давать временную разницу.
      </p>
      <div className="finance-fields">
        <label className="field">
          Дата сверки
          <Input
            type="date"
            value={date}
            max={today()}
            required
            onChange={(e) => DateSet(e.target.value)}
          />
        </label>
        <label className="field">
          Фактический остаток
          <Input
            required
            value={actual}
            onChange={(e) => A(e.target.value)}
            decimal="money"
          />
        </label>
        <label className="field">
          Причина корректировки
          <Input name="reason" />
        </label>
      </div>
      <p>
        По журналу на конец дня:{' '}
        {show(
          balanceAt(s, checking, date),
          s.accounts.find((a) => a.id === checking).currency,
        )}
      </p>
      <p>
        Расхождение:{' '}
        {(() => {
          try {
            return show(
              minor(actual) - balanceAt(s, checking, date),
              s.accounts.find((a) => a.id === checking).currency,
            );
          } catch {
            return 'Введите сумму';
          }
        })()}
      </p>
      <div className="form-actions">
        <button
          type="button"
          className="secondary-btn"
          onClick={() => {
            onAction('history', { date });
          }}
        >
          Найти причину
        </button>
        <button className="primary-btn" disabled={busy} value="confirm">
          Подтвердить совпадение
        </button>
        <button className="secondary-btn" disabled={busy} value="correct">
          Внести корректировку
        </button>
        <button
          type="button"
          className="text-btn"
          disabled={busy}
          onClick={onBack}
        >
          Отмена
        </button>
      </div>
      <p>
        Корректировка отражается отдельно от доходов, расходов и денежного
        потока.
      </p>
    </form>
  );
}
