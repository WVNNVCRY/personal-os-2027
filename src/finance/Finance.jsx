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
} from './accounts.js';
import RatesPanel from './RatesPanel';
import Select from '../components/Select';
import Input from '../components/Input';
import React, { useState } from 'react';
import { add, balances, id, minor, minimum, revise, usd } from './core';
import { mutate } from './store';
import { operationLabels as labels } from './operation-labels.js';

const money = (n) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(
    n / 100,
  );
export default function Finance({ state: s, onChange, rateStatus }) {
  const [error, E] = useState(''),
    [edit, Edit] = useState(null),
    [filter, F] = useState(''),
    [accountFilter, AF] = useState(''),
    [draft, Draft] = useState(null),
    [operationType, OperationType] = useState('expense'),
    [historyDate, HD] = useState(''),
    [accountWindow, SetAccountWindow] = useState(null),
    [busy, Busy] = useState(false);
  const saving = useRef(false);
  const operationModal = accountWindow?.screen === 'operation';
  const historyModal = accountWindow?.screen === 'history';
  const hidden = !!s?.preferences?.hideAmounts;
  const display = (n) => (hidden ? '••••••' : money(n));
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
    if (['income', 'expense', 'transfer', 'repayment'].includes(action)) {
      quick(action, account);
      return;
    }
    if (action === 'history') {
      history(account, options.date || '');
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
      <Input name={name} type={type} defaultValue={value} required />
    </label>
  );
  const assets = Object.entries(b.accounts).reduce(
      (n, [k, v]) => n + usd(v, s.accounts.find((a) => a.id === k).currency, s),
      0,
    ),
    liabilities = Object.entries(b.debts).reduce(
      (n, [k, v]) =>
        n +
        usd(
          v.principal + v.interest + v.fees,
          s.debts.find((a) => a.id === k).currency,
          s,
        ),
      0,
    );
  const operationForm = (
    <form
      id="operation-form"
      key={edit?.id || draft?.key || 'new'}
      className="panel form-panel"
      onSubmit={submit(
        (x, f) => {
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
          if (f.type === 'repayment') {
            for (const k of ['principal', 'interest', 'fees', 'cash'])
              o[k] = minor(f[k]);
            o.cashUsd = usd(
              o.cash,
              x.accounts.find((a) => a.id === o.account).currency,
              x,
            );
          }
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
              {s.debts.map((a) => (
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
                    !a.archived || [edit?.account, edit?.to].includes(a.id),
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
        {['received', 'principal', 'interest', 'fees', 'cash'].map(
          (k, i) =>
            ((k === 'received' && operationType === 'transfer') ||
              (k !== 'received' && operationType === 'repayment')) &&
            field(
              k,
              [
                'Получено при переводе',
                'Основной долг',
                'Проценты в платеже',
                'Комиссии в платеже',
                'Списано со счёта',
              ][i],
              'text',
              String((edit?.[k] || 0) / 100),
            ),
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
  const journal = (
    <div className="panel table-panel" id="finance-journal">
      <h3>Единый журнал</h3>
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
            <th>USD на дату записи</th>
            <th>Действия</th>
          </tr>
        </thead>
        <tbody>
          {[...s.operations]
            .reverse()
            .filter(
              (o) =>
                !(historyModal ? accountWindow.id : accountFilter) ||
                o.account ===
                  (historyModal ? accountWindow.id : accountFilter) ||
                o.to === (historyModal ? accountWindow.id : accountFilter),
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
                    : `${['opening', 'adjustment'].includes(o.type) && o.direction === -1 ? '−' : ''}${(o.amount / 100).toFixed(2)}`}
                </td>
                <td>{display(o.usd)}</td>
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
          <p>USD · локальная база · журнал как источник истины</p>
        </div>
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
      {error && !accountWindow && (
        <div role="alert" className="hint-box">
          {error}
        </div>
      )}
      <div className="finance-summary">
        {[
          ['Активы', assets],
          ['Долги', liabilities],
          ['Чистый капитал', assets - liabilities],
          ['Доходы за всё время', b.income],
          ['Расходы за всё время', b.expense],
          ['Денежный поток за всё время', b.cashflow],
          ['Корректировки остатков', b.adjustments],
        ].map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <strong>{display(v)}</strong>
          </div>
        ))}
      </div>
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
      <form
        className="panel form-panel"
        onSubmit={submit((x, f) => {
          if (
            !Number.isFinite(Number(f.rate)) ||
            Number(f.rate) < 0 ||
            Number(f.minimum) < 0 ||
            (Number(f.minimum) > 100 && f.minimumMode === 'percent')
          )
            throw Error('Некорректная ставка или платёж');
          const d = { ...f, id: id(), limit: minor(f.limit) };
          x.debts.push(d);
          return add(x, {
            type: 'debtOpening',
            debt: d.id,
            amount: minor(f.balance),
            date: f.date,
          });
        })}
      >
        <h3>Добавить долг</h3>
        <div className="finance-fields">
          {field('name', 'Название')}
          <label className="field">
            Тип
            <Select aria-label="Тип" name="type">
              <option value="card">Кредитка</option>
              <option value="loan">Кредит</option>
              <option value="personal">Личный долг</option>
            </Select>
          </label>
          {field('currency', 'Валюта', 'text', 'USD')}
          {field('balance', 'Текущий долг', 'text', '0')}
          {field('rate', 'Ставка %', 'number', '0')}
          <label className="field">
            Период ставки
            <Select aria-label="Период ставки" name="ratePeriod">
              <option value="year">Годовая</option>
              <option value="month">Месячная</option>
            </Select>
          </label>
          {field('minimum', 'Обязательный платёж', 'text', '0')}
          <label className="field">
            Режим обязательного платежа
            <Select aria-label="Режим обязательного платежа" name="minimumMode">
              <option value="fixed">Фиксированная сумма в валюте долга</option>
              <option value="percent">% от текущего долга</option>
            </Select>
          </label>
          {field('limit', 'Кредитный лимит (0 — нет)', 'text', '0')}
          {field(
            'date',
            'Дата остатка',
            'date',
            new Date().toLocaleDateString('en-CA'),
          )}
          {field('due', 'Следующий платёж', 'date')}
          {field('paymentDay', 'День платежа', 'number', '1')}
        </div>
        <button className="primary-btn">Создать долг</button>
      </form>
      <div className="panel">
        <h3>Долги и кредитки</h3>
        {s.debts.map((d) => {
          const v = b.debts[d.id],
            total = v.principal + v.interest + v.fees;
          return (
            <div key={d.id} className="hint-box">
              <b>
                {d.name} · {hidden ? '••••••' : (total / 100).toFixed(2)}{' '}
                {d.currency}
              </b>
              <p className={hidden ? 'amounts-masked' : ''}>
                Основной долг {(v.principal / 100).toFixed(2)} · проценты{' '}
                {(v.interest / 100).toFixed(2)} · комиссии{' '}
                {(v.fees / 100).toFixed(2)} · выплачено{' '}
                {(v.paid / 100).toFixed(2)}
              </p>
              <p className={hidden ? 'amounts-masked' : ''}>
                Платёж {(minimum(d, v) / 100).toFixed(2)} · {d.due} · ставка{' '}
                {d.rate}% / {d.ratePeriod === 'year' ? 'год' : 'месяц'} ·
                доступный лимит{' '}
                {d.limit ? ((d.limit - total) / 100).toFixed(2) : '—'}
              </p>
              <p className={hidden ? 'amounts-masked' : ''}>
                Прогноз процентов за условный месяц:{' '}
                {(
                  (v.principal * Number(d.rate)) /
                  (d.ratePeriod === 'year' ? 1200 : 100) /
                  100
                ).toFixed(2)}{' '}
                {d.currency}. Не начисляется автоматически; льготный период не
                моделируется.
              </p>
            </div>
          );
        })}
      </div>
      <form
        className="panel form-panel"
        onSubmit={submit((x, f) => {
          const d = x.debts.find((d) => d.id === f.debt);
          if (!d) throw Error('Выберите долг');
          if (
            !Number.isFinite(Number(f.rate)) ||
            Number(f.rate) < 0 ||
            Number(f.minimum) < 0 ||
            (f.minimumMode === 'percent' && Number(f.minimum) > 100) ||
            Number(f.paymentDay) < 1 ||
            Number(f.paymentDay) > 31
          )
            throw Error('Проверьте параметры долга');
          Object.assign(d, {
            name: f.name,
            rate: f.rate,
            minimum: f.minimum,
            minimumMode: f.minimumMode,
            ratePeriod: f.ratePeriod,
            due: f.due,
            paymentDay: f.paymentDay,
            limit: minor(f.limit),
          });
          return x;
        })}
      >
        <h3>Изменить параметры долга</h3>
        <div className="finance-fields">
          {select('debt', s.debts)}
          {field('name', 'Новое название')}
          {field('rate', 'Ставка %', 'number', '0')}
          <label className="field">
            Период ставки
            <Select aria-label="Период ставки" name="ratePeriod">
              <option value="year">Годовая</option>
              <option value="month">Месячная</option>
            </Select>
          </label>
          {field('minimum', 'Обязательный платёж', 'text', '0')}
          <label className="field">
            Режим обязательного платежа
            <Select aria-label="Режим обязательного платежа" name="minimumMode">
              <option value="fixed">Фиксированная сумма</option>
              <option value="percent">Процент</option>
            </Select>
          </label>
          {field('limit', 'Лимит', 'text', '0')}
          {field('due', 'Следующий платёж', 'date')}
          {field('paymentDay', 'День платежа', 'number', '1')}
        </div>
        <button className="secondary-btn">Обновить параметры</button>
        <p>Остаток меняется через операции в журнале.</p>
      </form>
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
          title={`${accountWindow.screen === 'details' ? 'Счёт' : accountWindow.screen === 'operation' ? (edit ? 'Изменить операцию' : labels[operationType]) : { edit: 'Редактировать счёт', opening: 'Начальный остаток', check: 'Сверка остатка', history: 'Операции' }[accountWindow.screen]} · ${s.accounts.find((a) => a.id === accountWindow.id)?.name || 'Счёт'}`}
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
