import FinanceHelp, { HelpButton, HelpLink } from './FinanceHelp';
import RepaymentEditor from './RepaymentForm';
import Debts from './Debts.jsx';
import HistoricalValuation from './HistoricalValuation.jsx';
import { plannedPayments, repay } from './debts.js';
import FinanceDialog from '../components/FinanceDialog';
import { useRef } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import Accounts, {
  AccountForm,
  AccountDetails,
  AccountMaintenance,
} from './Accounts.jsx';
import {
  replaceAdjustment,
  transferQuote,
  archiveAccount,
  deleteAccount,
  accountActionReason,
  accountMovement,
  journalEntry,
  today,
} from './accounts.js';
import RatesPanel from './RatesPanel';
import Select from '../components/Select';
import Input from '../components/Input';
import React, { useState } from 'react';
import {
  add,
  balances,
  id,
  minor,
  revise,
  rub,
  currentTotals,
  safeDifference,
} from './core';
import { mutate } from './store';
import { operationLabels as labels } from './operation-labels.js';

const money = (n) =>
  new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB' }).format(
    n / 100,
  );
export default function Finance(props) {
  return (
    <FinanceHelp>
      <FinanceContent {...props} />
    </FinanceHelp>
  );
}
function FinanceContent({ state: s, onChange, rateStatus }) {
  const [error, E] = useState(''),
    [edit, Edit] = useState(null),
    [filter, F] = useState(''),
    [accountFilter, AF] = useState(''),
    [draft, Draft] = useState(null),
    [operationType, OperationType] = useState('expense'),
    [historyDate, HD] = useState(''),
    [accountWindow, SetAccountWindow] = useState(null),
    [busy, Busy] = useState(false),
    [debtModalOpen, DebtModalOpen] = useState(false);
  const saving = useRef(false);
  const operationModal = accountWindow?.screen === 'operation';
  const historyModal = accountWindow?.screen === 'history';
  const lockedQuick = operationModal && !edit;
  const scopedAccount = historyModal ? accountWindow.id : accountFilter;
  const hidden = !!s?.preferences?.hideAmounts;
  const display = (n) =>
    hidden ? '••••••' : n === null ? 'Нужен курс' : money(n);
  const backToDetails = (notice = '') => {
    E('');
    Edit(null);
    Draft(null);
    OperationType('expense');
    SetAccountWindow((previous) =>
      previous ? { ...previous, screen: 'details', notice } : previous,
    );
  };
  const closeAccount = () => {
    if (saving.current) return;
    SetAccountWindow(null);
    Draft(null);
    Edit(null);
    E('');
  };
  const quick = (type, account) => {
    Edit(null);
    OperationType(type);
    Draft({ type, account, key: Date.now() });
    E('');
    SetAccountWindow({ id: account, screen: 'operation', notice: '' });
  };
  const history = (account, date = '') => {
    AF(account);
    HD(date);
    F('');
    E('');
    SetAccountWindow({ id: account, screen: 'history', notice: '' });
  };
  if (!s) return <p>Открытие IndexedDB…</p>;
  const b = balances(s);
  const apply = async (fn) => {
    if (saving.current) return false;
    saving.current = true;
    Busy(true);
    try {
      const next = await mutate(fn);
      onChange(next);
      E('');
      return true;
    } catch (e) {
      E(e.message);
      return false;
    } finally {
      saving.current = false;
      Busy(false);
    }
  };
  const openAccount = async (account, action = 'details', options = {}) => {
    if (saving.current) return;
    E('');
    const reason = accountActionReason(
      s,
      s.accounts.find((a) => a.id === account),
      action,
    );
    if (reason) {
      E(reason);
      return;
    }
    if (
      ['income', 'expense', 'transfer', 'repayment', 'refund'].includes(action)
    ) {
      quick(action, account);
      return;
    }
    if (action === 'history') {
      history(account, options.date || '');
      return;
    }
    if (
      action === 'archive' &&
      !s.accounts.find((a) => a.id === account)?.archived &&
      b.accounts[account] !== 0
    ) {
      SetAccountWindow({ id: account, screen: 'archive', notice: '' });
      return;
    }
    if (action === 'archive') {
      if (await apply((x) => archiveAccount(x, account)))
        SetAccountWindow((previous) =>
          previous
            ? {
                ...previous,
                screen: 'details',
                notice: 'Статус счёта обновлён',
              }
            : null,
        );
      return;
    }
    if (action === 'delete') {
      if (
        window.confirm('Удалить неиспользованный счёт?') &&
        (await apply((x) => deleteAccount(x, account)))
      )
        closeAccount();
      return;
    }
    SetAccountWindow({ id: account, screen: action, notice: '' });
  };
  const submit = (fn, onSuccess) => async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form));
    try {
      if (await apply((x) => fn(x, f))) {
        form.reset();
        onSuccess?.();
      }
    } catch (e) {
      E(e.message);
    }
  };
  const select = (name, items) => (
    <label className="field">
      Долг
      <Select aria-label="Долг" name={name} required>
        <option value="">Выберите</option>
        {items.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name} · {a.currency}
          </option>
        ))}
      </Select>
    </label>
  );
  const field = (name, title, type = 'text', value) => (
    <label className="field" key={name}>
      {title}
      <Input
        name={name}
        type={type}
        defaultValue={value}
        max={
          type === 'date'
            ? value && value > today()
              ? value
              : today()
            : undefined
        }
        required
      />
    </label>
  );
  const { assets, liabilities, net } = currentTotals(s);
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() + 30);
  const planned = plannedPayments(s, cutoff.toLocaleDateString('en-CA'));
  const repaymentForm = (
    <fieldset className="debt-dialog-fields" disabled={busy}>
      {!lockedQuick && (
        <label className="field">
          Тип
          <Select
            aria-label="Тип"
            value="repayment"
            onChange={(e) => OperationType(e.target.value)}
          >
            {Object.entries(labels)
              .filter(([k]) => k !== 'adjustment')
              .map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
          </Select>
        </label>
      )}
      <RepaymentEditor
        key={edit?.id || draft?.key || 'new'}
        state={s}
        previous={edit}
        accountId={lockedQuick ? accountWindow.id : undefined}
        onBack={() => backToDetails()}
        onSubmit={async (debt, fields) => {
          if (await apply((x) => repay(x, debt, fields, edit?.id))) {
            if (operationModal) backToDetails('Операция сохранена');
            else {
              Edit(null);
              OperationType('expense');
            }
          }
        }}
      />
    </fieldset>
  );
  const genericOperationForm = (
    <form
      id="operation-form"
      key={edit?.id || draft?.key || 'new'}
      className="panel form-panel"
      onSubmit={submit(
        (x, f) => {
          if (
            lockedQuick &&
            (f.type !== draft?.type || f.account !== accountWindow.id)
          )
            throw Error('Действие и счёт закреплены за открытой формой');
          const o = { ...f, amount: minor(f.amount) };
          if (f.direction) o.direction = Number(f.direction);
          if (f.type === 'opening') {
            o.direction = o.amount < 0 ? -1 : 1;
            o.amount = Math.abs(o.amount);
          }
          if (
            ![
              'opening',
              'income',
              'expense',
              'refund',
              'transfer',
              'repayment',
              'adjustment',
            ].includes(f.type)
          )
            delete o.account;
          if (
            ![
              'debtOpening',
              'purchase',
              'creditRefund',
              'interest',
              'fees',
              'repayment',
            ].includes(f.type)
          )
            delete o.debt;
          if (f.type !== 'transfer') delete o.to;
          if (f.type === 'transfer') o.received = minor(f.received);
          if (
            !edit &&
            [o.account, o.to]
              .filter(Boolean)
              .some((k) => x.accounts.find((a) => a.id === k)?.archived)
          )
            throw Error('Выберите активный счёт');
          const next =
            edit?.type === 'adjustment' && o.type !== 'adjustment'
              ? replaceAdjustment(x, edit.id, o)
              : edit
                ? revise(x, edit.id, o)
                : add(x, o);
          return next;
        },
        () => {
          if (operationModal) backToDetails('Операция сохранена');
          else {
            Draft(null);
            Edit(null);
          }
        },
      )}
    >
      <HelpLink
        topic={
          [
            'debtOpening',
            'purchase',
            'creditRefund',
            'interest',
            'fees',
          ].includes(operationType)
            ? 'debts'
            : operationType === 'adjustment'
              ? 'check'
              : operationType
        }
      />
      <h3>{edit ? 'Редактировать операцию' : 'Новая операция'}</h3>
      <p>
        {operationModal
          ? operationType === 'repayment'
            ? 'Укажите сумму в валюте долга и списание в валюте счёта. Распределите платёж на основной долг, ранее начисленные проценты и комиссии.'
            : operationType === 'transfer'
              ? 'Выберите счёт получения и фактически полученную сумму. Перевод между своими счетами не создаёт доход или расход.'
              : 'Сумма указывается в валюте выбранного счёта. Остаток обновится после сохранения.'
          : 'Выбирайте счёт для каждой операции. Погашение распределяется на основной долг, ранее начисленные проценты и комиссии. Для новых операций и изменённой суммы применяется текущий курс; курс прошлой даты можно задать вручную.'}
      </p>
      <div className="finance-fields">
        <label className="field">
          Тип
          <Select
            aria-label="Тип"
            name="type"
            disabled={lockedQuick}
            value={operationType}
            onChange={(e) => OperationType(e.target.value)}
          >
            {Object.entries(labels)
              .filter(
                ([k]) => k !== 'adjustment' || edit?.type === 'adjustment',
              )
              .map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
          </Select>
          {lockedQuick && (
            <input type="hidden" name="type" value={operationType} />
          )}
        </label>
        {field(
          'date',
          'Дата',
          'date',
          edit?.date || new Date().toLocaleDateString('en-CA'),
        )}
        {field('title', 'Описание', 'text', edit?.title || 'Операция')}
        {field(
          'amount',
          'Сумма',
          'text',
          edit
            ? String(
                (edit.amount *
                  (edit.type === 'opening' ? (edit.direction ?? 1) : 1)) /
                  100,
              )
            : '0',
        )}
        {[
          'opening',
          'income',
          'expense',
          'refund',
          'transfer',
          'repayment',
          'adjustment',
        ].includes(operationType) && (
          <label className="field">
            Счёт
            <Select
              aria-label="Счёт"
              name="account"
              disabled={lockedQuick}
              defaultValue={edit?.account || draft?.account || ''}
            >
              <option value="">Не применяется</option>
              {s.accounts
                .filter(
                  (a) =>
                    !a.archived || [edit?.account, edit?.to].includes(a.id),
                )
                .map((a) => (
                  <option value={a.id} key={a.id}>
                    {a.name} · {a.currency}
                  </option>
                ))}
            </Select>
            {lockedQuick && (
              <input type="hidden" name="account" value={accountWindow.id} />
            )}
          </label>
        )}
        {[
          'debtOpening',
          'purchase',
          'creditRefund',
          'interest',
          'fees',
          'repayment',
        ].includes(operationType) && (
          <label className="field">
            Долг
            <Select
              aria-label="Долг"
              name="debt"
              defaultValue={edit?.debt || ''}
            >
              <option value="">Не применяется</option>
              {s.debts
                .filter((a) => !a.archived || a.id === edit?.debt)
                .map((a) => (
                  <option value={a.id} key={a.id}>
                    {a.name} · {a.currency}
                  </option>
                ))}
            </Select>
          </label>
        )}
        <label className="field">
          Категория
          <Select
            aria-label="Категория"
            name="category"
            defaultValue={edit?.category || ''}
          >
            <option value="">Без категории</option>
            {s.categories.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </label>
        {operationType === 'transfer' && (
          <label className="field">
            Счёт назначения
            <Select
              aria-label="Счёт назначения"
              name="to"
              defaultValue={edit?.to || ''}
            >
              <option value="">Для перевода</option>
              {s.accounts
                .filter(
                  (a) =>
                    (!a.archived || [edit?.account, edit?.to].includes(a.id)) &&
                    a.id !== (edit?.account || draft?.account || ''),
                )
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
            </Select>
          </label>
        )}
        {edit?.type === 'adjustment' && (
          <label className="field">
            Направление корректировки
            <Select
              aria-label="Направление корректировки"
              name="direction"
              defaultValue={String(edit.direction)}
            >
              <option value="1">Увеличение</option>
              <option value="-1">Уменьшение</option>
            </Select>
          </label>
        )}
        {operationType === 'transfer' &&
          field(
            'received',
            'Получено при переводе',
            'text',
            String((edit?.received || 0) / 100),
          )}
      </div>
      {operationType === 'transfer' && (
        <p>
          <button
            type="button"
            className="secondary-btn"
            onClick={(e) => {
              try {
                const form = e.currentTarget.form,
                  f = Object.fromEntries(new FormData(form));
                form.elements.received.value = (
                  transferQuote(s, f.account, f.to, minor(f.amount)) / 100
                ).toFixed(2);
                E('');
              } catch (error) {
                E(error.message);
              }
            }}
          >
            Подставить сумму по курсу
          </button>{' '}
          Справочный расчёт; укажите фактически полученную сумму, если банк
          применил другой курс.
        </p>
      )}
      <div className="form-actions">
        <button className="primary-btn" disabled={busy}>
          Сохранить операцию
        </button>
        {(edit || operationModal) && (
          <button
            type="button"
            disabled={busy}
            className="secondary-btn"
            onClick={() => {
              Edit(null);
              Draft(null);
              backToDetails();
              OperationType('expense');
            }}
          >
            Отмена
          </button>
        )}{' '}
      </div>
    </form>
  );
  const operationForm =
    operationType === 'repayment' ? repaymentForm : genericOperationForm;
  const journal = (
    <div className="panel table-panel" id="finance-journal">
      <h3>Единый журнал</h3>
      <HelpLink topic="history" />
      <Select
        aria-label="Счёт в журнале"
        value={historyModal ? accountWindow.id : accountFilter}
        disabled={historyModal}
        onChange={(e) => AF(e.target.value)}
      >
        <option value="">Все счета</option>
        {s.accounts.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name} · {a.currency}
          </option>
        ))}
      </Select>
      {historyDate && (
        <p>
          Операции до {historyDate}{' '}
          <button className="text-btn" onClick={() => HD('')}>
            Показать все даты
          </button>
        </p>
      )}
      <Input
        aria-label="Поиск по журналу"
        placeholder="Поиск по описанию или дате"
        value={filter}
        onChange={(e) => F(e.target.value)}
      />
      <table>
        <thead>
          <tr>
            <th>Дата</th>
            <th>Описание</th>
            <th>Тип</th>
            <th>Сумма</th>
            <th>RUB на дату записи</th>
            <th>Действия</th>
          </tr>
        </thead>
        <tbody>
          {[...s.operations]
            .sort((a, b) => b.date.localeCompare(a.date) || b.order - a.order)
            .filter(
              (o) =>
                !(historyModal ? accountWindow.id : accountFilter) ||
                accountMovement(o, scopedAccount) !== null,
            )
            .filter((o) => !historyDate || o.date <= historyDate)
            .filter((o) => (o.title + ' ' + o.date).includes(filter))
            .map((o) => (
              <tr key={o.id}>
                <td>{o.date}</td>
                <td>{o.title}</td>
                <td>{labels[o.type]}</td>
                <td>
                  {hidden
                    ? '••••••'
                    : (() => {
                        const entry = journalEntry(s, o, scopedAccount);
                        return `${entry.amount < 0 ? '−' : entry.amount > 0 ? '+' : ''}${new Intl.NumberFormat('ru-RU', { style: 'currency', currency: entry.currency }).format(Math.abs(entry.amount) / 100)}`;
                      })()}
                  <small className="journal-counterparty">
                    {journalEntry(s, o, scopedAccount).counterparty}
                  </small>
                </td>
                <td>
                  {journalEntry(s, o, scopedAccount).rub === null
                    ? 'Нужен исторический курс'
                    : display(journalEntry(s, o, scopedAccount).rub)}
                </td>
                <td>
                  <button
                    className="text-btn"
                    onClick={() => {
                      Edit(o);
                      OperationType(o.type);
                      E('');
                      if (historyModal) {
                        SetAccountWindow((previous) => ({
                          ...previous,
                          screen: 'operation',
                          notice: '',
                        }));
                      } else
                        document
                          .getElementById('operation-form')
                          ?.scrollIntoView({ behavior: 'smooth' });
                    }}
                  >
                    Изменить
                  </button>
                  <button
                    className="text-btn"
                    onClick={() =>
                      apply((x) => ({
                        ...x,
                        operations: x.operations.filter((a) => a.id !== o.id),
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
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Финансы 2.0</h1>
          <p>RUB · локальная база · журнал как источник истины</p>
        </div>
        <HelpButton />
      </div>
      <button
        className="secondary-btn privacy-toggle"
        aria-pressed={hidden}
        onClick={() =>
          apply((x) => ({
            ...x,
            preferences: { ...x.preferences, hideAmounts: !hidden },
          }))
        }
      >
        {hidden ? <Eye size={16} /> : <EyeOff size={16} />}{' '}
        {hidden ? 'Показать суммы' : 'Скрыть суммы'}
      </button>
      {error && !accountWindow && !debtModalOpen && (
        <div role="alert" className="hint-box">
          {error}
        </div>
      )}
      <div className="finance-summary">
        {[
          ['Активы', assets],
          ['Долги', liabilities],
          ['Чистый капитал', net],
          ['Доходы за всё время', b.income],
          ['Расходы за всё время', b.expense],
          ['Денежный поток за всё время', b.cashflow],
          ['Корректировки остатков', b.adjustments],
          ['Обязательства до 30 дней', planned.unvalued ? null : planned.total],
          [
            'После этих обязательств',
            planned.unvalued ? null : safeDifference(assets, planned.total),
          ],
        ].map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <strong>{display(v)}</strong>
          </div>
        ))}
      </div>
      <HistoricalValuation state={s} apply={apply} />
      {b.unvalued > 0 && (
        <p className="hint-box">
          Исторические итоги частичные: {b.unvalued} записей без оценки в RUB.
        </p>
      )}
      {s.pending.length > 0 && (
        <div className="panel">
          <h3>Миграция: требуется сверка ({s.pending.length})</h3>
          <p>
            Старые записи сохранены без изменений. В них нет связей со счетами и
            распределения погашений. Они не включены в новые расчёты. Внесите
            подтверждённые операции вручную; исходные записи остаются в
            резервной копии.
          </p>
          <details>
            <summary>Исходные записи</summary>
            <pre>{JSON.stringify(s.pending, null, 2)}</pre>
          </details>
        </div>
      )}
      <div className="two-col">
        <RatesPanel state={s} onChange={onChange} status={rateStatus} />
        <AccountForm state={s} apply={apply} />
      </div>
      <Accounts
        state={s}
        apply={apply}
        hidden={hidden}
        busy={busy}
        onOpen={openAccount}
      />
      <Debts state={s} onChange={onChange} onDialogChange={DebtModalOpen} />
      <form
        className="panel form-panel"
        onSubmit={submit((x, f) => {
          x.categories.push({ id: id(), name: f.name });
          return x;
        })}
      >
        <h3>Категории</h3>
        {field('name', 'Название категории')}
        <button className="secondary-btn">Добавить</button>
        <p>{s.categories.map((c) => c.name).join(' · ')}</p>
      </form>
      {!operationModal && operationForm}
      {!historyModal && journal}
      {accountWindow && (
        <FinanceDialog
          title={`${accountWindow.screen === 'details' ? 'Счёт' : accountWindow.screen === 'operation' ? (edit ? 'Изменить операцию' : labels[operationType]) : { edit: 'Редактировать счёт', opening: 'Начальный остаток', check: 'Сверка остатка', history: 'Операции', archive: 'Архивирование' }[accountWindow.screen]} · ${s.accounts.find((a) => a.id === accountWindow.id)?.name || 'Счёт'}`}
          busy={busy}
          onClose={closeAccount}
          onBack={
            accountWindow.screen === 'details'
              ? undefined
              : () => backToDetails()
          }
          viewKey={`${accountWindow.id}:${accountWindow.screen}:${edit?.id || ''}`}
        >
          {error && (
            <p className="hint-box" role="alert">
              {error}
            </p>
          )}
          {!s.accounts.some((a) => a.id === accountWindow.id) ? (
            <p>
              Счёт больше не существует. Закройте окно, чтобы вернуться к
              списку.
            </p>
          ) : accountWindow.screen === 'details' ? (
            <AccountDetails
              state={s}
              accountId={accountWindow.id}
              hidden={hidden}
              busy={busy}
              notice={accountWindow.notice}
              onAction={(action, options) =>
                openAccount(accountWindow.id, action, options)
              }
            />
          ) : accountWindow.screen === 'archive' ? (
            <div className="panel form-panel">
              <p>
                Убрать счёт в архив? Его остаток{' '}
                {hidden
                  ? '••••••'
                  : new Intl.NumberFormat('ru-RU', {
                      style: 'currency',
                      currency: s.accounts.find(
                        (a) => a.id === accountWindow.id,
                      ).currency,
                    }).format(b.accounts[accountWindow.id] / 100)}{' '}
                останется в активах и общей аналитике. История сохранится.
              </p>
              <HelpLink topic="archive" />
              <button
                className="primary-btn"
                disabled={busy}
                onClick={async () => {
                  if (await apply((x) => archiveAccount(x, accountWindow.id)))
                    backToDetails('Статус счёта обновлён');
                }}
              >
                Подтвердить архивирование
              </button>
              <button className="secondary-btn" onClick={() => backToDetails()}>
                Отмена
              </button>
            </div>
          ) : operationModal ? (
            operationForm
          ) : historyModal ? (
            journal
          ) : (
            <AccountMaintenance
              key={`${accountWindow.id}:${accountWindow.screen}`}
              screen={accountWindow.screen}
              accountId={accountWindow.id}
              state={s}
              apply={apply}
              hidden={hidden}
              busy={busy}
              onBack={() => backToDetails()}
              onSaved={backToDetails}
              onAction={(action, options) =>
                openAccount(accountWindow.id, action, options)
              }
            />
          )}
        </FinanceDialog>
      )}
    </>
  );
}
