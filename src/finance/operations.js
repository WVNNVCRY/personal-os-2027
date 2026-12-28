import { confirmHistory } from './confirmation.js';
import {
  add,
  revise,
  minor,
  validate,
  balances,
  safeDifference,
} from './core.js';
import { replaceAdjustment } from './accounts.js';
import { operationLabels } from './operation-labels.js';
export function operationSignature(operation) {
  return JSON.stringify(
    Object.keys(operation)
      .sort()
      .map((key) => [key, operation[key]]),
  );
}
export function checkOperation(state, operationId, expected) {
  const previous = state.operations.find((o) => o.id === operationId);
  if (!previous) throw Error('Операция больше не существует');
  if (expected && operationSignature(previous) !== operationSignature(expected))
    throw Error(
      'Операция изменилась в другой вкладке. Закройте форму и откройте запись заново.',
    );
  return previous;
}
export function saveOperation(state, fields, operationId, expected) {
  const previous = operationId
    ? checkOperation(state, operationId, expected)
    : undefined;
  if (
    !Object.hasOwn(operationLabels, fields.type) ||
    (!previous && fields.type === 'adjustment')
  )
    throw Error('Выберите тип операции; корректировка создаётся через сверку');
  const title = String(fields.title || '').trim();
  if (!title || title.length > 300)
    throw Error('Описание: от 1 до 300 символов');
  const o = {
    type: fields.type,
    title,
    date: fields.date,
    amount: minor(fields.amount),
    category: fields.category ?? previous?.category ?? '',
  };
  if (
    [
      'opening',
      'income',
      'expense',
      'refund',
      'transfer',
      'repayment',
      'adjustment',
    ].includes(o.type)
  )
    o.account = fields.account;
  if (
    [
      'debtOpening',
      'purchase',
      'creditRefund',
      'interest',
      'fees',
      'repayment',
    ].includes(o.type)
  )
    o.debt = fields.debt;
  if (o.type === 'opening') {
    o.direction = o.amount < 0 ? -1 : 1;
    o.amount = Math.abs(o.amount);
  }
  if (o.type === 'adjustment') o.direction = Number(fields.direction);
  if (o.type === 'debtOpening') {
    o.openingInterest = minor(
      fields.openingInterest ?? String((previous?.openingInterest || 0) / 100),
    );
    o.openingFees = minor(
      fields.openingFees ?? String((previous?.openingFees || 0) / 100),
    );
  }
  if (o.type === 'transfer') {
    o.to = fields.to;
    o.received = minor(fields.received);
  }
  if (o.type === 'repayment') {
    for (const key of ['cash', 'principal', 'interest', 'fees'])
      o[key] = minor(fields[key]);
    o.obligation = fields.obligation ?? previous?.obligation ?? '';
  }
  const quotes = fields.confirmations ?? [];
  if (!previous && quotes.length) {
    o.id = quotes[0].fact.id;
    if (!o.id || state.operations.some((row) => row.id === o.id))
      throw Error('Операция уже существует');
  }
  // The R20 editor supplies confirmations even when the selection is empty.
  // Never use closing quotes to fill a missing historical RUB side.
  const basis = fields.confirmations
    ? { ...state, version: 4, rates: { RUB: '1' } }
    : state;
  const draft =
    previous?.type === 'adjustment' && o.type !== 'adjustment'
      ? replaceAdjustment(basis, previous.id, o)
      : previous
        ? revise(basis, previous.id, o)
        : add(basis, o);
  const next = { ...draft, rates: state.rates };
  if (!quotes.length) return next;
  if (quotes.some((q) => q.fact.id !== (previous?.id ?? o.id)))
    throw Error('Проверьте операцию');
  return confirmHistory(next, quotes);
}
export function deleteOperation(state, operationId, expected) {
  checkOperation(state, operationId, expected);
  return validate({
    ...state,
    operations: state.operations.filter((o) => o.id !== operationId),
  });
}
export function operationPreview(before, after) {
  const old = balances(before),
    next = balances(after);
  // A difference of partial subtotals cannot confirm the effect of an edit.
  const delta = (key) =>
    old.unvalued || next.unvalued ? null : safeDifference(next[key], old[key]);
  return {
    accounts: after.accounts
      .filter((a) => old.accounts[a.id] !== next.accounts[a.id])
      .map((a) => ({
        ...a,
        before: old.accounts[a.id],
        after: next.accounts[a.id],
      })),
    debts: after.debts
      .filter((d) =>
        ['principal', 'interest', 'fees'].some(
          (k) => old.debts[d.id]?.[k] !== next.debts[d.id][k],
        ),
      )
      .map((d) => ({ ...d, before: old.debts[d.id], after: next.debts[d.id] })),
    income: delta('income'),
    expense: delta('expense'),
    cashflow: delta('cashflow'),
  };
}
export function operationTypeReason(state, type, previous) {
  if (previous?.type === type) return '';
  const accounts = state.accounts.filter((a) => !a.archived),
    debts = state.debts.filter((d) => !d.archived);
  if (
    [
      'income',
      'expense',
      'refund',
      'transfer',
      'opening',
      'repayment',
    ].includes(type) &&
    !accounts.length
  )
    return 'Добавьте активный счёт';
  if (type === 'transfer' && accounts.length < 2)
    return 'Нужны два активных счёта';
  if (
    ['fees', 'interest', 'debtOpening', 'repayment'].includes(type) &&
    !debts.length
  )
    return 'Добавьте активный долг';
  if (
    ['purchase', 'creditRefund'].includes(type) &&
    !debts.some((d) => d.type === 'card')
  )
    return 'Добавьте активную кредитку';
  if (
    type === 'creditRefund' &&
    !debts.some(
      (d) => d.type === 'card' && balances(state).debts[d.id].principal > 0,
    )
  )
    return 'Нет основного долга для возврата';
  if (
    type === 'repayment' &&
    !debts.some((d) => {
      const b = balances(state).debts[d.id];
      return b.principal + b.interest + b.fees > 0;
    })
  )
    return 'Нет задолженности для погашения';
  if (
    type === 'opening' &&
    !accounts.some(
      (a) =>
        !state.operations.some(
          (o) => o.type === 'opening' && o.account === a.id,
        ),
    )
  )
    return 'Начальные остатки уже созданы — редактируйте их в журнале';
  if (
    type === 'debtOpening' &&
    !debts.some(
      (d) =>
        !state.operations.some(
          (o) => o.type === 'debtOpening' && o.debt === d.id,
        ),
    )
  )
    return 'Начальные долги уже созданы — редактируйте их в журнале';
  return '';
}
