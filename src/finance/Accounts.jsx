import FinanceDialog from '../components/FinanceDialog';
import { activeQuote, DAY } from './rates.js';
import React, { useState, useEffect } from 'react';
import Input from '../components/Input';
import Select from '../components/Select';
import { balances, minor, revise, usd } from './core';
import {
  accountTypes,
  colors,
  icons,
  today,
  saveAccount,
  archiveAccount,
  deleteAccount,
  reorderAccounts,
  balanceAt,
  reconcile,
  reconciliationStatus,
} from './accounts.js';
const amount = (n, c) =>
  new Intl.NumberFormat('ru-RU', { style: 'currency', currency: c }).format(
    n / 100,
  );
export function AccountForm({ account, apply, close, state }) {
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
          close?.();
        }
        B(false);
      }}
    >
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
        {!account && (
          <>
            <label className="field">
              Начальный остаток
              <Input
                name="balance"
                required
                defaultValue="0"
                inputMode="decimal"
              />
            </label>
            <label className="field">
              Дата остатка
              <Input name="date" type="date" required defaultValue={today()} />
            </label>
          </>
        )}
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
      </div>
      {!account && (
        <p className="muted">
          Начальный остаток не является доходом. Для RUB и EUR сначала сохраните
          курсы валют.
        </p>
      )}
      {duplicate && (
        <p className="muted">
          Счёт с таким названием уже существует. Проверьте, не создаёте ли вы
          дубликат; сохранение разрешено.
        </p>
      )}
      <label className="account-checkbox">
        <input
          type="checkbox"
          name="allowNegative"
          defaultChecked={account ? account.allowNegative !== false : false}
        />{' '}
        Разрешить отрицательный баланс
      </label>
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
export default function Accounts({
  state: s,
  apply,
  hidden,
  onQuick,
  onHistory,
  error,
  busy,
  onDialogChange,
}) {
  const [editing, Edit] = useState(null),
    [checking, Check] = useState(null),
    [opening, Opening] = useState(null),
    [tab, Tab] = useState('active'),
    [currency, C] = useState(''),
    [type, T] = useState(''),
    [sort, Sort] = useState('custom'),
    [query, Q] = useState(''),
    [drag, D] = useState(null),
    [date, DateSet] = useState(today()),
    [actual, A] = useState(''),
    [openingPreview, OP] = useState(null);
  useEffect(() => {
    onDialogChange(!!(editing || checking || opening));
    return () => onDialogChange(false);
  }, [editing, checking, opening, onDialogChange]);
  const quote = activeQuote(s);
  const stale =
    quote &&
    quote.source !== 'manual' &&
    Date.now() >= (quote.nextUpdateAt || quote.fetchedAt + DAY);
  const b = balances(s),
    show = (n, c) => (hidden ? '••••••' : amount(n, c));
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
          usd(b.accounts[c.id], c.currency, s) -
          usd(b.accounts[a.id], a.currency, s)
        );
      } catch {
        return 0;
      }
    });
  const move = (account, delta) => {
    const index = s.accounts.findIndex((a) => a.id === account.id),
      target = s.accounts[index + delta];
    if (target) apply((x) => reorderAccounts(x, account.id, target.id));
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
            onChange={(e) => Tab(e.target.value)}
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
            <option value="balance">По остатку в USD</option>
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
      <div className="accounts-grid">
        {accounts.map((a) => {
          let equivalent;
          try {
            equivalent = show(usd(b.accounts[a.id], a.currency, s), 'USD');
          } catch {
            equivalent = 'Нет курса';
          }
          const last = (s.reconciliations || [])
            .filter((r) => r.account === a.id)
            .at(-1);
          return (
            <article
              className="account-card"
              key={a.id}
              aria-label={`Счёт ${a.name}`}
              style={{ '--account-color': a.color || colors[0] }}
              onDragOver={(e) => {
                if (sort === 'custom') e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                const source = e.dataTransfer.getData('text/plain') || drag;
                if (source && sort === 'custom')
                  apply((x) => reorderAccounts(x, source, a.id));
                D(null);
              }}
            >
              <div className="account-card-heading">
                <span className="account-icon" aria-hidden="true">
                  {a.icon || icons[0]}
                </span>
                <div>
                  <h4>{a.name}</h4>
                  <small>
                    {a.type} · {a.currency}
                    {a.archived ? ' · Архив' : ''}
                  </small>
                </div>
                <button
                  className="text-btn drag-handle"
                  draggable={sort === 'custom'}
                  aria-label={`Переместить ${a.name}`}
                  title="Перетащите или используйте стрелки вверх/вниз"
                  onDragStart={(e) => {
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
              </div>
              <strong className="account-balance">
                {show(b.accounts[a.id], a.currency)}
              </strong>
              {a.currency !== 'USD' && (
                <small>
                  ≈ {equivalent} ·{' '}
                  {stale
                    ? 'курс устарел'
                    : quote?.source === 'manual'
                      ? 'ручной курс'
                      : 'сохранённый курс'}
                </small>
              )}
              {a.note && <p className="account-note">{a.note}</p>}
              {last && (
                <p className="muted">
                  {reconciliationStatus(s, last)} · {last.date}
                </p>
              )}
              {!a.archived && (
                <div className="account-actions">
                  {[
                    ['income', 'Пополнить'],
                    ['expense', 'Списать'],
                    ['transfer', 'Перевести'],
                    ['repayment', 'Погасить долг'],
                  ].map(([t, label]) => (
                    <button
                      key={t}
                      className="secondary-btn"
                      onClick={() => onQuick(t, a.id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
              <div className="account-actions">
                <button className="text-btn" onClick={() => Edit(a.id)}>
                  Редактировать
                </button>
                <button className="text-btn" onClick={() => onHistory(a.id)}>
                  Операции
                </button>
                <button
                  className="text-btn"
                  onClick={() => {
                    Check(a.id);
                    DateSet(today());
                    A('');
                  }}
                >
                  Сверить остаток
                </button>
                <button
                  className="text-btn"
                  onClick={() => {
                    Opening(a.id);
                    OP(null);
                  }}
                >
                  Исправить начальный остаток
                </button>
                <button
                  className="text-btn"
                  onClick={() => apply((x) => archiveAccount(x, a.id))}
                >
                  {a.archived ? 'Восстановить' : 'В архив'}
                </button>
                {!s.operations.some(
                  (o) =>
                    (o.account === a.id || o.to === a.id) &&
                    (o.type !== 'opening' || o.amount !== 0),
                ) && (
                  <button
                    className="text-btn"
                    onClick={() => {
                      if (window.confirm('Удалить неиспользованный счёт?'))
                        apply((x) => deleteAccount(x, a.id));
                    }}
                  >
                    Удалить
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
      {editing && (
        <FinanceDialog
          title="Настройки счёта"
          busy={busy}
          onClose={() => Edit(null)}
        >
          {error && (
            <p className="hint-box" role="alert">
              {error}
            </p>
          )}
          <AccountForm
            key={editing}
            state={s}
            account={s.accounts.find((a) => a.id === editing)}
            apply={apply}
            close={() => {
              if (!busy) Edit(null);
            }}
          />
        </FinanceDialog>
      )}
      {opening && (
        <FinanceDialog
          title="Начальный остаток счёта"
          busy={busy}
          onClose={() => Opening(null)}
        >
          {error && (
            <p className="hint-box" role="alert">
              {error}
            </p>
          )}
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
                Opening(null);
            }}
          >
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
                onClick={() => Opening(null)}
              >
                Отмена
              </button>
            </div>
          </form>
        </FinanceDialog>
      )}
      {checking && (
        <FinanceDialog
          title="Сверка счёта"
          busy={busy}
          onClose={() => Check(null)}
        >
          {error && (
            <p className="hint-box" role="alert">
              {error}
            </p>
          )}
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
                Check(null);
            }}
          >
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
                  inputMode="decimal"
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
                  Check(null);
                  onHistory(checking, date);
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
                onClick={() => Check(null)}
              >
                Отмена
              </button>
            </div>
            <p>
              Корректировка отражается отдельно от доходов, расходов и денежного
              потока.
            </p>
          </form>
        </FinanceDialog>
      )}
    </section>
  );
}
