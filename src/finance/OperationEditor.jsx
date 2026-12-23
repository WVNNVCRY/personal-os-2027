import React, { useState } from 'react';
import Input from '../components/Input';
import Select from '../components/Select';
import { HelpLink } from './FinanceHelp.jsx';
import { CategorySelect } from './Categories.jsx';
import RepaymentEditor from './RepaymentForm.jsx';
import { operationLabels as labels } from './operation-labels';
import {
  saveOperation,
  operationPreview,
  operationTypeReason,
} from './operations';
import { transferQuote, today } from './accounts';
import { minor } from './core';
const money = (n, c = 'RUB') =>
  new Intl.NumberFormat('ru-RU', { style: 'currency', currency: c }).format(
    n / 100,
  );
const accountTypes = [
  'opening',
  'income',
  'expense',
  'refund',
  'transfer',
  'adjustment',
];
const debtTypes = [
  'debtOpening',
  'purchase',
  'creditRefund',
  'interest',
  'fees',
];
function initial(previous, accountId) {
  return {
    type: previous?.type || 'expense',
    date: previous?.date || today(),
    title: previous?.title || 'Операция',
    amount: previous
      ? String(
          (previous.amount *
            (previous.type === 'opening' ? (previous.direction ?? 1) : 1)) /
            100,
        )
      : '',
    account: previous?.account || accountId || '',
    to: previous?.to || '',
    debt: previous?.debt || '',
    category: previous?.category || '',
    received: previous?.received ? String(previous.received / 100) : '',
    direction: String(previous?.direction || 1),
    openingInterest: String((previous?.openingInterest || 0) / 100),
    openingFees: String((previous?.openingFees || 0) / 100),
  };
}
export default function OperationEditor({
  state,
  previous,
  accountId,
  lockedType,
  type,
  onTypeChange,
  onSave,
  onCancel,
  busy,
}) {
  const [fields, F] = useState(() => ({
      ...initial(previous, accountId),
      ...(lockedType ? { type: lockedType } : {}),
      ...(type ? { type } : {}),
    })),
    [preview, P] = useState(null),
    [error, E] = useState(''),
    [generation, Generation] = useState(0);
  const currentType = lockedType || type || fields.type;
  const values = {
    ...fields,
    type: currentType,
    ...(accountId ? { account: accountId } : {}),
  };
  const update = (name, value) => {
    P(null);
    E('');
    F((old) => {
      const next = { ...old, [name]: value };
      if (['account', 'to', 'amount'].includes(name)) {
        const source = state.accounts.find((a) => a.id === next.account),
          target = state.accounts.find((a) => a.id === next.to);
        if (source && target && source.currency === target.currency)
          next.received = next.amount;
        else if (name === 'to' && old.to !== value) next.received = '';
      }
      return next;
    });
  };
  const changeType = (value) => {
    P(null);
    E('');
    F((old) => ({
      ...old,
      type: value,
      account:
        accountTypes.includes(value) || value === 'repayment'
          ? old.account
          : '',
      debt: debtTypes.includes(value) || value === 'repayment' ? old.debt : '',
      to: value === 'transfer' ? old.to : '',
      received: value === 'transfer' ? old.received : '',
      amount: value !== 'opening' ? old.amount.replace(/^-/, '') : old.amount,
    }));
    onTypeChange?.(value);
  };
  const source = state.accounts.find((a) => a.id === values.account),
    debt = state.debts.find((d) => d.id === values.debt);
  const typePicker = (
    <label className="field">
      Тип
      <Select
        name="type"
        aria-label="Тип"
        value={currentType}
        disabled={!!lockedType}
        onChange={(e) => changeType(e.target.value)}
      >
        {Object.entries(labels)
          .filter(
            ([k]) => k !== 'adjustment' || previous?.type === 'adjustment',
          )
          .map(([key, label]) => (
            <option
              key={key}
              value={key}
              disabled={!!operationTypeReason(state, key, previous)}
            >
              {label}
            </option>
          ))}
      </Select>
    </label>
  );
  const save = async (data) => {
    E('');
    const result = await onSave(data);
    if (result && !previous) {
      F({ ...initial(undefined, accountId), type: currentType });
      P(null);
      Generation((n) => n + 1);
    }
    return result;
  };
  const cancel = () => {
    if (onCancel) onCancel();
    else {
      F(initial(undefined, accountId));
      P(null);
      E('');
      Generation((n) => n + 1);
      onTypeChange?.('expense');
    }
  };
  if (currentType === 'repayment')
    return (
      <fieldset className="debt-dialog-fields" disabled={busy}>
        {!lockedType && typePicker}
        <RepaymentEditor
          key={previous?.id || generation}
          state={state}
          previous={previous}
          accountId={accountId}
          onBack={cancel}
          onSubmit={(debt, entry) =>
            save({
              ...entry,
              debt,
              type: 'repayment',
              category: entry.category ?? fields.category,
            })
          }
        />
      </fieldset>
    );
  const picker = (name, label, items, locked = false) => (
    <label className="field">
      {label}
      <Select
        name={name}
        aria-label={label}
        value={values[name]}
        disabled={locked}
        required
        onChange={(e) => update(name, e.target.value)}
      >
        <option value="">Выберите</option>
        {items.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
            {item.currency ? ` · ${item.currency}` : ''}
            {item.archived ? ' (архив)' : ''}
          </option>
        ))}
      </Select>
    </label>
  );
  const input = (name, label, type = 'text') => (
    <label className="field">
      {label}
      <Input
        name={name}
        aria-label={label}
        type={type}
        required
        value={values[name]}
        max={
          name === 'date'
            ? previous?.date > today()
              ? previous.date
              : today()
            : undefined
        }
        maxLength={name === 'title' ? 300 : undefined}
        onChange={(e) => update(name, e.target.value)}
      />
    </label>
  );
  const eligibleAccounts = state.accounts.filter(
    (a) =>
      (!a.archived || a.id === previous?.account) &&
      (currentType !== 'opening' ||
        (previous?.type === 'opening' && previous.account === a.id) ||
        !state.operations.some(
          (o) =>
            o.type === 'opening' && o.account === a.id && o.id !== previous?.id,
        )),
  );
  const eligibleDebts = state.debts.filter(
    (d) =>
      (!d.archived || d.id === previous?.debt) &&
      (!['purchase', 'creditRefund'].includes(currentType) ||
        d.type === 'card' ||
        (previous?.type === currentType && previous.debt === d.id)) &&
      (currentType !== 'debtOpening' ||
        (previous?.type === 'debtOpening' && previous.debt === d.id) ||
        !state.operations.some(
          (o) =>
            o.type === 'debtOpening' &&
            o.debt === d.id &&
            o.id !== previous?.id,
        )),
  );
  return (
    <form
      id={
        previous
          ? 'operation-edit-form'
          : accountId
            ? 'account-operation-form'
            : 'operation-form'
      }
      className="panel form-panel"
      onSubmit={async (e) => {
        e.preventDefault();
        await save(values);
      }}
    >
      <h3>{previous ? 'Редактировать операцию' : 'Новая операция'}</h3>
      <HelpLink
        topic={
          lockedType ? lockedType : previous ? 'journal-edit' : 'operations'
        }
      />
      <p className="small-note">
        Суммы — в валюте выбранного счёта или долга. Прошлая дата сама по себе
        не загружает исторический курс; при необходимости сначала задайте ручной
        курс.
      </p>
      {operationTypeReason(state, currentType, previous) && (
        <p className="hint-box">
          {operationTypeReason(state, currentType, previous)}
        </p>
      )}
      <fieldset className="debt-dialog-fields" disabled={busy}>
        <div className="finance-fields">
          {typePicker}
          {input('date', 'Дата', 'date')}
          {input('title', 'Описание')}
          {input('amount', 'Сумма')}
          {accountTypes.includes(currentType) &&
            picker('account', 'Счёт', eligibleAccounts, !!accountId)}
          {debtTypes.includes(currentType) &&
            picker('debt', 'Долг', eligibleDebts)}
          {currentType === 'transfer' &&
            picker(
              'to',
              'Счёт назначения',
              state.accounts.filter(
                (a) =>
                  a.id !== values.account &&
                  (!a.archived || a.id === previous?.to),
              ),
            )}
          <CategorySelect
            state={state}
            value={fields.category}
            onChange={(e) => update('category', e.target.value)}
          />
          {currentType === 'transfer' &&
            input('received', 'Получено при переводе')}
          {currentType === 'adjustment' && (
            <label className="field">
              Направление корректировки
              <Select
                aria-label="Направление корректировки"
                value={fields.direction}
                onChange={(e) => update('direction', e.target.value)}
              >
                <option value="1">Увеличение</option>
                <option value="-1">Уменьшение</option>
              </Select>
            </label>
          )}
          {currentType === 'debtOpening' && (
            <>
              {input('openingInterest', 'Начальные проценты')}
              {input('openingFees', 'Начальные комиссии')}
            </>
          )}
        </div>
        <p className="small-note">
          {currentType === 'debtOpening'
            ? 'Основной долг указан в поле «Сумма». Начальные проценты и комиссии учитываются отдельно, без нового расхода.'
            : `Валюта суммы: ${debtTypes.includes(currentType) ? debt?.currency || 'выберите долг' : source?.currency || 'выберите счёт'}`}
        </p>
        {currentType === 'transfer' && (
          <button
            type="button"
            className="secondary-btn"
            onClick={() => {
              try {
                update(
                  'received',
                  (
                    transferQuote(
                      state,
                      values.account,
                      values.to,
                      minor(values.amount),
                    ) / 100
                  ).toFixed(2),
                );
              } catch (e) {
                E(e.message);
              }
            }}
          >
            Подставить сумму по курсу
          </button>
        )}
        {error && (
          <p role="alert" className="hint-box">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button className="primary-btn">Сохранить операцию</button>
          <button
            type="button"
            className="secondary-btn"
            onClick={() => {
              try {
                P(
                  operationPreview(
                    state,
                    saveOperation(state, values, previous?.id, previous),
                  ),
                );
                E('');
              } catch (e) {
                E(e.message);
              }
            }}
          >
            Проверить пересчёт
          </button>
          {(previous || onCancel) && (
            <button type="button" className="secondary-btn" onClick={cancel}>
              Отмена
            </button>
          )}
        </div>
        {preview && (
          <div className="hint-box" role="status">
            <strong>Предпросмотр без сохранения</strong>
            {preview.accounts.map((a) => (
              <p key={a.id}>
                {a.name}: {money(a.before, a.currency)} →{' '}
                {money(a.after, a.currency)}
              </p>
            ))}
            {preview.debts.map((d) => (
              <p key={d.id}>
                {d.name}: основной {money(d.after.principal, d.currency)},
                проценты {money(d.after.interest, d.currency)}, комиссии{' '}
                {money(d.after.fees, d.currency)}
              </p>
            ))}
            <p>
              Изменение доходов {money(preview.income)} · расходов{' '}
              {money(preview.expense)} · денежного потока{' '}
              {money(preview.cashflow)}
            </p>
          </div>
        )}
      </fieldset>
    </form>
  );
}
