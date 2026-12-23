import {
  add,
  balances,
  id,
  minor,
  revise,
  validate,
  validDate,
} from './core.js';
export const accountTypes = [
  'Дебетовая карта',
  'Наличные',
  'Банковский счёт',
  'Накопительный счёт',
  'Кошелёк',
];
export const colors = [
  '#6366f1',
  '#0891b2',
  '#059669',
  '#d97706',
  '#db2777',
  '#64748b',
];
export const icons = ['💳', '💵', '🏦', '🐷', '👛', '💼'];
export const today = () => new Date().toLocaleDateString('en-CA');
export function saveAccount(s, fields, accountId) {
  const previous = s.accounts.find((a) => a.id === accountId);
  if (accountId && !previous) throw Error('Счёт не найден');
  const name = fields.name.trim();
  if (!name || name.length > 80) throw Error('Название: от 1 до 80 символов');
  if (!accountTypes.includes(fields.type)) throw Error('Выберите тип счёта');
  const used = s.operations.some(
    (o) =>
      (o.account === accountId || o.to === accountId) &&
      (o.type !== 'opening' || o.amount !== 0),
  );
  if (previous && previous.currency !== fields.currency && used)
    throw Error('Валюта счёта с операциями недоступна для изменения');
  if (
    (!previous || previous.currency !== fields.currency) &&
    !['RUB', 'USD', 'EUR'].includes(fields.currency)
  )
    throw Error('Выберите RUB, USD или EUR');
  const account = {
    ...previous,
    id: previous?.id || id(),
    name,
    type: fields.type,
    currency: fields.currency,
    note: fields.note || '',
    color: colors.includes(fields.color) ? fields.color : colors[0],
    icon: icons.includes(fields.icon) ? fields.icon : icons[0],
    allowNegative: fields.allowNegative === 'on',
  };
  const next = {
    ...s,
    accounts: previous
      ? s.accounts.map((a) => (a.id === account.id ? account : a))
      : [...s.accounts, account],
  };
  return previous
    ? validate(next)
    : add(next, {
        type: 'opening',
        account: account.id,
        amount: Math.abs(minor(fields.balance)),
        direction: minor(fields.balance) < 0 ? -1 : 1,
        date: fields.date,
        title: 'Начальный остаток',
      });
}
export function archiveAccount(s, accountId) {
  return validate({
    ...s,
    accounts: s.accounts.map((a) =>
      a.id === accountId ? { ...a, archived: !a.archived } : a,
    ),
  });
}
export function deleteAccount(s, accountId) {
  if (
    s.operations.some(
      (o) =>
        (o.account === accountId || o.to === accountId) &&
        (o.type !== 'opening' || o.amount !== 0),
    )
  )
    throw Error('У счёта есть история — используйте архив');
  return validate({
    ...s,
    accounts: s.accounts.filter((a) => a.id !== accountId),
    operations: s.operations.filter((o) => o.account !== accountId),
    ...(s.reconciliations
      ? {
          reconciliations: s.reconciliations.filter(
            (r) => r.account !== accountId,
          ),
        }
      : {}),
  });
}
export function reorderAccounts(s, source, destination) {
  const accounts = [...s.accounts];
  const from = accounts.findIndex((a) => a.id === source),
    to = accounts.findIndex((a) => a.id === destination);
  if (from < 0 || to < 0) throw Error('Счёт не найден');
  accounts.splice(to, 0, accounts.splice(from, 1)[0]);
  return { ...s, accounts };
}
export function balanceAt(s, account, date) {
  return balances({
    ...s,
    operations: s.operations.filter((o) => o.date <= date),
  }).accounts[account];
}
function signature(s, account, date) {
  return JSON.stringify(
    s.operations
      .filter(
        (o) => o.date <= date && (o.account === account || o.to === account),
      )
      .map((o) => [
        o.id,
        o.type,
        o.date,
        o.amount,
        o.received,
        o.cash,
        o.direction,
      ]),
  );
}
export function reconciliationStatus(s, r) {
  return r.signature === signature(s, r.account, r.date)
    ? 'Сверено'
    : 'Требует повторной сверки';
}
export function reconcile(s, account, date, actual, reason, correct = false) {
  if (
    !s.accounts.some((a) => a.id === account) ||
    !validDate(date) ||
    date > today()
  )
    throw Error('Проверьте счёт и дату сверки');
  const amount = minor(actual),
    delta = amount - balanceAt(s, account, date);
  let next = s,
    adjustment;
  if (delta) {
    if (s.accounts.find((a) => a.id === account)?.archived)
      throw Error('Для корректировки восстановите счёт из архива');
    if (!correct)
      throw Error(
        'Остатки не совпадают — найдите причину или внесите корректировку',
      );
    if (!reason.trim()) throw Error('Укажите причину корректировки');
    next = add(s, {
      type: 'adjustment',
      account,
      date,
      amount: Math.abs(delta),
      direction: Math.sign(delta),
      title: reason.trim(),
    });
    adjustment = next.operations.at(-1).id;
  }
  return {
    ...next,
    reconciliations: [
      ...(s.reconciliations || []),
      {
        id: id(),
        account,
        date,
        actual: amount,
        adjustment,
        signature: signature(next, account, date),
      },
    ],
  };
}
export function replaceAdjustment(s, operationId, changes) {
  const old = s.operations.find((o) => o.id === operationId);
  if (
    old?.type !== 'adjustment' ||
    !['income', 'expense', 'refund'].includes(changes.type)
  )
    throw Error('Выберите реальный доход, расход или возврат');
  const next = revise(s, operationId, { ...changes, account: old.account });
  const before = balances(s).accounts[old.account],
    after = balances(next).accounts[old.account];
  if (before !== after)
    throw Error('Замена должна сохранять влияние на остаток');
  return next;
}

export function transferQuote(s, source, destination, amount) {
  const from = s.accounts.find((a) => a.id === source),
    to = s.accounts.find((a) => a.id === destination);
  if (
    !from ||
    !to ||
    source === destination ||
    !Number.isSafeInteger(amount) ||
    amount <= 0
  )
    throw Error('Выберите два разных счёта и положительную сумму');
  const rate = (currency) => {
    const value = String(s.rates[currency] || '');
    if (!/^\d+(\.\d{1,8})?$/.test(value) || Number(value) <= 0)
      throw Error('Нет сохранённого курса ' + currency);
    const [whole, fraction = ''] = value.split('.');
    return BigInt(whole + fraction.padEnd(8, '0'));
  };
  if (from.currency === to.currency) return amount;
  const denominator = rate(to.currency),
    numerator = BigInt(amount) * rate(from.currency);
  const received = Number((numerator + denominator / 2n) / denominator);
  if (!Number.isSafeInteger(received) || received <= 0)
    throw Error('Сумма перевода вне допустимого диапазона');
  return received;
}

// Native-currency effect on one account, including the receiving transfer leg.
export function accountMovement(operation, accountId) {
  if (operation.type === 'transfer' && operation.to === accountId)
    return operation.received;
  if (operation.account !== accountId) return null;
  switch (operation.type) {
    case 'opening':
      return operation.amount * (operation.direction ?? 1);
    case 'income':
    case 'refund':
      return operation.amount;
    case 'expense':
    case 'transfer':
      return -operation.amount;
    case 'repayment':
      return -operation.cash;
    case 'adjustment':
      return operation.amount * operation.direction;
    default:
      return null;
  }
}
export function recentAccountOperations(state, accountId) {
  return state.operations
    .filter((operation) => accountMovement(operation, accountId) !== null)
    .sort(
      (a, b) => b.date.localeCompare(a.date) || (b.order || 0) - (a.order || 0),
    )
    .slice(0, 5);
}
export function accountActions(state, account) {
  return [
    ...(!account.archived
      ? [
          ['income', 'Добавить доход'],
          ['expense', 'Добавить расход'],
          ['transfer', 'Перевести'],
          ['repayment', 'Погасить долг'],
        ]
      : []),
    ...(!account.archived ? [['refund', 'Возврат покупки']] : []),
    ['edit', 'Редактировать'],
    ['history', 'Операции'],
    ['check', 'Сверить остаток'],
    ['opening', 'Исправить начальный остаток'],
    ['archive', account.archived ? 'Восстановить' : 'В архив'],
    ...(!state.operations.some(
      (o) =>
        (o.account === account.id || o.to === account.id) &&
        (o.type !== 'opening' || o.amount !== 0),
    )
      ? [['delete', 'Удалить']]
      : []),
  ];
}

export function accountActionReason(state, account, action) {
  if (
    action === 'transfer' &&
    !state.accounts.some((a) => a.id !== account.id && !a.archived)
  )
    return 'Добавьте второй активный счёт';
  if (
    action === 'repayment' &&
    !state.debts.some(
      (d) =>
        !d.archived &&
        ((b) => b.principal + b.interest + b.fees > 0)(
          balances(state).debts[d.id],
        ),
    )
  )
    return 'Нет активных долгов для погашения';
  if (
    action === 'opening' &&
    !state.operations.some(
      (o) => o.type === 'opening' && o.account === account.id,
    )
  )
    return 'Начальная операция отсутствует';
  return '';
}

export function journalEntry(state, operation, accountId) {
  const source = state.accounts.find((a) => a.id === operation.account);
  const target = state.accounts.find((a) => a.id === operation.to);
  const debt = state.debts.find((d) => d.id === operation.debt);
  const account = state.accounts.find((a) => a.id === accountId);
  const native =
    operation.amount +
    (operation.type === 'debtOpening'
      ? (operation.openingInterest || 0) + (operation.openingFees || 0)
      : 0);
  const negative =
    ['expense', 'transfer', 'repayment', 'creditRefund'].includes(
      operation.type,
    ) ||
    (['opening', 'adjustment'].includes(operation.type) &&
      operation.direction === -1);
  return {
    amount: account
      ? accountMovement(operation, account.id)
      : native * (negative ? -1 : 1),
    currency: account?.currency || debt?.currency || source?.currency || 'RUB',
    rub:
      account && operation.type === 'repayment'
        ? operation.cashRub
        : operation.rub,
    counterparty:
      operation.type === 'transfer'
        ? `${source?.name || 'Счёт'} → ${target?.name || 'Счёт'}`
        : operation.type === 'repayment'
          ? `${source?.name || 'Счёт'} → ${debt?.name || 'Долг'}`
          : debt?.name || source?.name || '',
  };
}
