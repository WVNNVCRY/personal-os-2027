import { decimalText } from '../components/decimal.js';
import {
  add,
  balances,
  id,
  minor,
  minimum,
  percentage,
  revise,
  validate,
  rub,
  categoryForOperation,
  valuationAmount,
} from './core.js';
import { today, transferQuote } from './accounts.js';
export const debtTypes = {
  card: 'Кредитка',
  loan: 'Кредит',
  personal: 'Личный долг',
};
export function debtTotal(b) {
  const total = b.principal + b.interest + b.fees;
  if (!Number.isSafeInteger(total))
    throw Error('Превышен допустимый размер долга');
  return total;
}
export function creditLimit(debt, balance) {
  if (debt.type !== 'card' || !debt.limit) return null;
  const total = debtTotal(balance);
  return {
    available: Math.max(0, debt.limit - total),
    excess: Math.max(0, total - debt.limit),
  };
}
export function debtAt(state, debt, date) {
  return balances({
    ...state,
    operations: state.operations.filter((o) => o.date <= date),
  }).debts[debt];
}
export function allocate(amount, balance) {
  if (
    !Number.isSafeInteger(amount) ||
    amount <= 0 ||
    amount > debtTotal(balance)
  )
    throw Error('Сумма должна быть больше нуля и не превышать долг');
  const fees = Math.min(amount, balance.fees),
    interest = Math.min(amount - fees, balance.interest);
  return { fees, interest, principal: amount - fees - interest };
}
export function saveDebt(state, fields, debtId) {
  const old = state.debts.find((d) => d.id === debtId);
  if (debtId && !old) throw Error('Долг не найден');
  const name = fields.name.trim();
  if (!name || name.length > 80 || !Object.hasOwn(debtTypes, fields.type))
    throw Error('Проверьте название и тип долга');
  if (
    !['RUB', 'USD', 'EUR', ...(old ? [old.currency] : [])].includes(
      fields.currency,
    )
  )
    throw Error('Выберите валюту');
  const used =
    state.operations.some(
      (o) =>
        o.debt === debtId &&
        (o.type !== 'debtOpening' ||
          o.amount ||
          o.openingInterest ||
          o.openingFees),
    ) || (state.obligations || []).some((p) => p.debt === debtId);
  if (
    old &&
    used &&
    (old.currency !== fields.currency || old.type !== fields.type)
  )
    throw Error('Тип и валюта закреплены историей');
  const rate = decimalText(fields.rate ?? '');
  if (rate) percentage(10000, rate);
  const mode = fields.minimumMode || 'none';
  if (!['none', 'fixed', 'percent'].includes(mode))
    throw Error('Выберите правило платежа');
  const min = decimalText(fields.minimum || '0');
  if (
    (mode === 'fixed' && minor(min) < 0) ||
    (mode === 'percent' && (Number(min) < 0 || Number(min) > 100))
  )
    throw Error('Проверьте обязательный платёж');
  if (mode === 'percent') percentage(10000, min);
  const day = Number(fields.paymentDay || 1);
  if (!Number.isInteger(day) || day < 1 || day > 31)
    throw Error('День платежа от 1 до 31');
  const limit = minor(fields.limit || '0');
  if (limit < 0) throw Error('Лимит не может быть отрицательным');
  if (!['year', 'month'].includes(fields.ratePeriod))
    throw Error('Выберите период ставки');
  if (
    fields.due &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(fields.due) ||
      !Number.isFinite(Date.parse(fields.due)) ||
      new Date(fields.due + 'T00:00:00Z').toISOString().slice(0, 10) !==
        fields.due)
  )
    throw Error('Некорректная дата платежа');
  const debt = {
    ...old,
    id: old?.id || id(),
    name,
    type: fields.type,
    currency: fields.currency,
    rate,
    ratePeriod: fields.ratePeriod,
    minimumMode: mode,
    minimum: min,
    limit: fields.type === 'card' ? limit : 0,
    due: fields.due || '',
    paymentDay: day,
    note: fields.note || '',
    color: fields.color || '#6366f1',
    icon: fields.icon || '💳',
  };
  const next = {
    ...state,
    debts: old
      ? state.debts.map((d) => (d.id === debt.id ? debt : d))
      : [...state.debts, debt],
  };
  return old
    ? validate(next)
    : add(next, {
        type: 'debtOpening',
        debt: debt.id,
        date: fields.date,
        amount: minor(fields.balance || '0'),
        openingInterest: minor(fields.openingInterest || '0'),
        openingFees: minor(fields.openingFees || '0'),
        title: 'Начальное состояние долга',
      });
}
export function saveOpening(state, debt, fields) {
  const op = state.operations.find(
    (o) => o.debt === debt && o.type === 'debtOpening',
  );
  if (!op) throw Error('Начальная операция не найдена');
  return revise(state, op.id, {
    amount: minor(fields.balance),
    openingInterest: minor(fields.openingInterest),
    openingFees: minor(fields.openingFees),
    date: fields.date,
  });
}
export function confirmObligation(state, debt, fields, periodId) {
  const selectedDebt = state.debts.find((d) => d.id === debt);
  if (!selectedDebt) throw Error('Долг не найден');
  if (selectedDebt.archived && !periodId)
    throw Error('Для новой выписки восстановите долг из архива');
  const amount = minor(fields.amount);
  if (amount < 0) throw Error('Сумма не может быть отрицательной');
  if (
    (state.obligations || []).some(
      (p) => p.debt === debt && p.start === fields.start && p.id !== periodId,
    )
  )
    throw Error('Этот период уже подтверждён');
  const period = {
    id: periodId || id(),
    debt,
    amount,
    start: fields.start,
    due: fields.due,
    confirmedAt: new Date().toISOString(),
  };
  if (
    periodId &&
    !(state.obligations || []).some((p) => p.id === periodId && p.debt === debt)
  )
    throw Error('Период не найден');
  return validate({
    ...state,
    obligations: periodId
      ? state.obligations.map((p) => (p.id === periodId ? period : p))
      : [...(state.obligations || []), period],
  });
}
export function obligationState(state, period, date = today()) {
  let paid = 0;
  for (const o of state.operations) {
    if (o.type !== 'repayment' || o.obligation !== period.id || o.date > date)
      continue;
    paid += o.amount;
    if (!Number.isSafeInteger(paid))
      throw Error('Превышен допустимый размер суммы');
  }
  const remaining = Math.max(0, period.amount - paid);
  const status = !remaining
    ? 'Оплачен'
    : period.due < date
      ? 'Просрочен'
      : paid
        ? 'Частично оплачен'
        : Date.parse(period.due) - Date.parse(date) <= 7 * 86400000
          ? 'Скоро платёж'
          : 'Ожидает оплаты';
  return { ...period, paid, remaining, status };
}
export function nearestObligation(state, debt, date = today()) {
  return (
    (state.obligations || [])
      .filter((p) => p.debt === debt)
      .map((p) => obligationState(state, p, date))
      .filter((p) => p.remaining > 0)
      .sort((a, b) => a.due.localeCompare(b.due))[0] || null
  );
}
export function monthlyDate(year, month, day) {
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(Math.min(day, last)).padStart(2, '0')}`;
}
export function nextDue(debt, date = today()) {
  if (debt.due && debt.due >= date) return debt.due;
  const [y, m] = date.split('-').map(Number),
    day = Number(debt.paymentDay || 1);
  const candidate = monthlyDate(y, m - 1, day);
  return candidate >= date
    ? candidate
    : monthlyDate(m === 12 ? y + 1 : y, m === 12 ? 0 : m, day);
}
export function repay(state, debt, fields, operationId) {
  const previous =
    operationId && state.operations.find((o) => o.id === operationId);
  if (operationId && (previous?.type !== 'repayment' || previous.debt !== debt))
    throw Error('Погашение долга не найдено');
  const d = state.debts.find((d) => d.id === debt),
    a = state.accounts.find((a) => a.id === fields.account);
  if (!d || !a || (!operationId && (d.archived || a.archived)))
    throw Error('Выберите активный долг и счёт');
  const amount = minor(fields.amount),
    split = {
      principal: minor(fields.principal),
      interest: minor(fields.interest),
      fees: minor(fields.fees),
    };
  if (
    amount <= 0 ||
    amount >
      debtTotal(
        debtAt(
          {
            ...state,
            operations: state.operations.filter((o) => o.id !== operationId),
          },
          debt,
          fields.date,
        ),
      )
  )
    throw Error('Платёж превышает долг на выбранную дату');
  const operation = {
    type: 'repayment',
    debt,
    account: a.id,
    date: fields.date,
    title: fields.title || 'Погашение долга',
    amount,
    cash: minor(fields.cash),
    ...split,
    obligation: fields.obligation ?? previous?.obligation ?? '',
    ...(fields.category !== undefined
      ? {
          category: categoryForOperation(
            state,
            fields.category,
            state.operations.find((o) => o.id === operationId),
          ),
        }
      : {}),
  };
  return operationId
    ? revise(state, operationId, operation)
    : add(state, operation);
}
export function cashQuote(state, debt, account, amount) {
  const d = state.debts.find((d) => d.id === debt),
    a = state.accounts.find((a) => a.id === account);
  if (!d || !a) throw Error('Выберите счёт');
  const virtual = {
    ...state,
    accounts: [...state.accounts, { id: 'quote-debt', currency: d.currency }],
  };
  return transferQuote(virtual, 'quote-debt', a.id, amount);
}
export function archiveDebt(state, debt) {
  return validate({
    ...state,
    debts: state.debts.map((d) =>
      d.id === debt ? { ...d, archived: !d.archived } : d,
    ),
  });
}
export function deleteDebt(state, debt) {
  if (
    state.operations.some(
      (o) =>
        o.debt === debt &&
        (o.type !== 'debtOpening' ||
          o.amount ||
          o.openingInterest ||
          o.openingFees),
    ) ||
    (state.obligations || []).some((p) => p.debt === debt)
  )
    throw Error('Есть история — используйте архив');
  return validate({
    ...state,
    debts: state.debts.filter((d) => d.id !== debt),
    operations: state.operations.filter((o) => o.debt !== debt),
  });
}
export function reorderDebts(state, source, destination) {
  const list = [...state.debts],
    from = list.findIndex((d) => d.id === source),
    to = list.findIndex((d) => d.id === destination);
  if (from < 0 || to < 0) throw Error('Долг не найден');
  list.splice(to, 0, list.splice(from, 1)[0]);
  return { ...state, debts: list };
}
export function forecastInterest(debt, balance) {
  try {
    if (
      !['year', 'month'].includes(debt.ratePeriod) ||
      !Number.isSafeInteger(balance.principal) ||
      balance.principal < 0
    )
      return null;
    const rate = String(debt.rate ?? '');
    if (!/^\d+(\.\d{1,4})?$/.test(rate)) return null;
    const [whole, fraction = ''] = rate.split('.'),
      scale =
        10n ** BigInt(fraction.length) *
        BigInt(debt.ratePeriod === 'year' ? 1200 : 100);
    const value = Number(
      (BigInt(balance.principal) * BigInt(whole + fraction) + scale / 2n) /
        scale,
    );
    return Number.isSafeInteger(value) ? value : null;
  } catch {
    return null;
  }
}
export { minimum };

export function plannedPayments(state, through, date = today()) {
  let total = 0,
    unvalued = 0;
  for (const p of state.obligations || []) {
    const d = state.debts.find((d) => d.id === p.debt),
      remaining = obligationState(state, p, date).remaining;
    if (p.due > through || !remaining) continue;
    try {
      const converted = rub(remaining, d.currency, state);
      if (!Number.isSafeInteger(total + converted))
        throw Error('Слишком большая сумма');
      total += converted;
    } catch {
      unvalued++;
    }
  }
  return { total, unvalued };
}

export function debtActions(state, debt) {
  const unused =
    !state.operations.some(
      (o) =>
        o.debt === debt.id &&
        (o.type !== 'debtOpening' ||
          o.amount ||
          o.openingInterest ||
          o.openingFees),
    ) && !(state.obligations || []).some((p) => p.debt === debt.id);
  return [
    ...(!debt.archived
      ? [
          ['repay', 'Погасить'],
          ...(debt.type === 'card'
            ? [
                ['purchase', 'Покупка по кредитке'],
                ['creditRefund', 'Возврат на кредитку'],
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
    ['archive', debt.archived ? 'Восстановить' : 'В архив'],
    ...(unused ? [['delete', 'Удалить']] : []),
  ];
}
export function debtActionReason(state, debt, action) {
  if (!debt) return 'Долг не найден';
  if (
    debt.archived &&
    [
      'repay',
      'purchase',
      'creditRefund',
      'interest',
      'fees',
      'statement',
    ].includes(action)
  )
    return 'Сначала восстановите долг из архива';
  const balance = balances(state).debts[debt.id];
  if (['purchase', 'creditRefund'].includes(action) && debt.type !== 'card')
    return 'Покупки и возвраты доступны только для кредиток';
  if (action === 'repay' && !debtTotal(balance))
    return 'Нет задолженности для погашения';
  if (action === 'repay' && !state.accounts.some((a) => !a.archived))
    return 'Добавьте активный счёт списания';
  if (action === 'creditRefund' && !balance.principal)
    return 'Нет основного долга для возврата';
  if (
    action === 'opening' &&
    !state.operations.some(
      (o) => o.type === 'debtOpening' && o.debt === debt.id,
    )
  )
    return 'Начальная операция отсутствует';
  return '';
}
export function debtMovement(operation) {
  if (
    ![
      'debtOpening',
      'purchase',
      'creditRefund',
      'interest',
      'fees',
      'repayment',
    ].includes(operation.type)
  )
    return null;
  const value = valuationAmount(operation);
  return ['repayment', 'creditRefund'].includes(operation.type)
    ? -value
    : value;
}
const debtActionsWithAmount = ['purchase', 'creditRefund', 'interest', 'fees'];
export function saveDebtOperation(state, debtId, fields, operationId) {
  const debt = state.debts.find((d) => d.id === debtId),
    previous = state.operations.find((o) => o.id === operationId);
  if (
    !debt ||
    (operationId &&
      (previous?.debt !== debtId ||
        !debtActionsWithAmount.includes(previous.type)))
  )
    throw Error('Операция долга не найдена');
  if (!debtActionsWithAmount.includes(fields.type))
    throw Error('Выберите действие долга');
  if (!previous && debt.archived)
    throw Error('Сначала восстановите долг из архива');
  if (
    ['purchase', 'creditRefund'].includes(fields.type) &&
    debt.type !== 'card'
  )
    throw Error('Покупки и возвраты доступны только для кредиток');
  const amount = minor(fields.amount);
  if (
    fields.type === 'creditRefund' &&
    amount >
      debtAt(
        {
          ...state,
          operations: state.operations.filter((o) => o.id !== operationId),
        },
        debtId,
        fields.date,
      ).principal
  )
    throw Error(
      'Возврат превышает основной долг на выбранную дату. Положительный остаток кредитки пока не поддерживается.',
    );
  const operation = {
    type: fields.type,
    debt: debtId,
    amount,
    date: fields.date,
    title: fields.title || 'Операция долга',
  };
  return operationId
    ? revise(state, operationId, operation)
    : add(state, operation);
}
export function openingPreview(state, debtId, fields) {
  const old = state.operations.find(
    (o) => o.debt === debtId && o.type === 'debtOpening',
  );
  if (!old) throw Error('Начальная операция отсутствует');
  if (
    [fields.balance, fields.openingInterest, fields.openingFees].some(
      (value) => minor(value) < 0,
    )
  )
    throw Error('Начальные компоненты не могут быть отрицательными');
  // Replay the proposed opening in ledger order, including intermediate deficits.
  const opening = {
    ...old,
    date: fields.date ?? old.date,
    amount: minor(fields.balance),
    openingInterest: minor(fields.openingInterest),
    openingFees: minor(fields.openingFees),
  };
  const history = state.operations.map((o) => (o.id === old.id ? opening : o));
  const { principal, interest, fees } = balances(
    { ...state, operations: history },
    true,
  ).debts[debtId];
  return { principal, interest, fees };
}
export function deleteObligation(state, debtId, periodId) {
  if (
    !(state.obligations || []).some(
      (p) => p.id === periodId && p.debt === debtId,
    )
  )
    throw Error('Период не найден');
  if (state.operations.some((o) => o.obligation === periodId))
    throw Error('У периода есть погашения. Сначала исправьте их привязку.');
  return validate({
    ...state,
    obligations: state.obligations.filter((p) => p.id !== periodId),
  });
}
export function deleteDebtOperation(state, debtId, operationId) {
  if (!state.operations.some((o) => o.id === operationId && o.debt === debtId))
    throw Error('Операция долга не найдена');
  return validate({
    ...state,
    operations: state.operations.filter((o) => o.id !== operationId),
  });
}
