import { decimalText } from '../components/decimal.js';
import { divideDecimal } from './divide.js';
export const empty = () => ({
  version: 3,
  baseCurrency: 'RUB',
  obligations: [],
  accounts: [],
  debts: [],
  categories: [],
  operations: [],
  rates: { RUB: '1' },
  pending: [],
});
export const id = () => crypto.randomUUID();
export function minor(value) {
  value = decimalText(value);
  if (!/^-?\d+(\.\d{1,2})?$/.test(String(value)))
    throw Error('Введите сумму с точностью до копейки / цента');
  const [a, b = ''] = String(value).replace('-', '').split('.');
  const n = Number(a) * 100 + Number(b.padEnd(2, '0'));
  if (!Number.isSafeInteger(n)) throw Error('Слишком большая сумма');
  return String(value).startsWith('-') ? -n : n;
}
export function rub(n, c, s) {
  const r = String(s.rates[c] || '');
  if (!/^\d+(\.\d{1,8})?$/.test(r) || Number(r) <= 0)
    throw Error('Укажите курс ' + c + ' к RUB');
  const [a, b = ''] = r.split('.');
  const scale = 10n ** BigInt(b.length);
  const product = BigInt(n) * BigInt(a + b);
  const result = Number(
    (product + (product < 0n ? -scale / 2n : scale / 2n)) / scale,
  );
  if (!Number.isSafeInteger(result))
    throw Error('Превышен допустимый размер суммы');
  return result;
}
export function balances(s) {
  const accounts = Object.fromEntries(s.accounts.map((a) => [a.id, 0]));
  const debts = Object.fromEntries(
    s.debts.map((a) => [a.id, { principal: 0, interest: 0, fees: 0, paid: 0 }]),
  );
  let income = 0,
    expense = 0,
    cashflow = 0,
    adjustments = 0;
  for (const o of s.operations) {
    const d = debts[o.debt];
    const n = o.amount;
    const u = o.rub ?? 0;
    switch (o.type) {
      case 'adjustment':
        accounts[o.account] += n * o.direction;
        adjustments += u * o.direction;
        break;
      case 'opening':
        accounts[o.account] += n * (o.direction ?? 1);
        break;
      case 'income':
        accounts[o.account] += n;
        income += u;
        cashflow += u;
        break;
      case 'expense':
        accounts[o.account] -= n;
        expense += u;
        cashflow -= u;
        break;
      case 'refund':
        accounts[o.account] += n;
        expense -= u;
        cashflow += u;
        break;
      case 'transfer':
        accounts[o.account] -= n;
        accounts[o.to] += o.received;
        break;
      case 'debtOpening':
        d.principal += n;
        d.interest += o.openingInterest || 0;
        d.fees += o.openingFees || 0;
        break;
      case 'purchase':
        d.principal += n;
        expense += u;
        break;
      case 'creditRefund':
        d.principal -= n;
        expense -= u;
        break;
      case 'interest':
      case 'fees':
        d[o.type] += n;
        expense += u;
        break;
      case 'repayment':
        accounts[o.account] -= o.cash;
        d.principal -= o.principal;
        d.interest -= o.interest;
        d.fees -= o.fees;
        d.paid += n;
        cashflow -= o.cashRub ?? 0;
        break;
      default:
        throw Error('Неизвестный тип операции');
    }
  }
  const unvalued = s.operations.filter(
    (o) =>
      ([
        'income',
        'expense',
        'refund',
        'purchase',
        'creditRefund',
        'interest',
        'fees',
        'adjustment',
      ].includes(o.type) &&
        o.rub === null) ||
      (o.type === 'repayment' && o.cashRub === null),
  ).length;
  return { accounts, debts, income, expense, cashflow, adjustments, unvalued };
}
export function validate(s) {
  if (s.rates?.RUB !== '1' || s.baseCurrency !== 'RUB')
    throw Error('Базовая валюта должна быть RUB');
  if (![3, 4].includes(s.version)) throw Error('Неверная версия');
  for (const key of [
    'accounts',
    'debts',
    'categories',
    'operations',
    'pending',
  ])
    if (!Array.isArray(s[key])) throw Error('Неверный формат ' + key);
  for (const key of ['accounts', 'debts', 'categories', 'operations'])
    if (new Set(s[key].map((x) => x.id)).size !== s[key].length)
      throw Error('Повторяющийся ID');
  for (const o of s.operations) {
    if (s.version === 4) {
      for (const value of [o.usd, o.cashUsd]) {
        if (value != null && (!Number.isSafeInteger(value) || value < 0))
          throw Error('Некорректная оценка USD');
      }
    }
    // v4 separates missing conversion from legacy exemptions and confirmed zero.
    const missingRate =
      s.version === 4 &&
      o.rub === null &&
      operationCurrency(s, o) !== 'RUB' &&
      o.rateToRub == null;
    const missingCashRate =
      s.version === 4 &&
      o.cashRub === null &&
      s.accounts.find((a) => a.id === o.account)?.currency !== 'RUB' &&
      o.cashRateToRub == null;
    if (
      !Number.isSafeInteger(o.amount) ||
      o.amount < 0 ||
      !(
        (Number.isSafeInteger(o.rub) && o.rub >= 0) ||
        (o.rub === null && (o.legacyValuation === true || missingRate))
      ) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(o.date)
    )
      throw Error('Некорректная операция');
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(o.date) ||
      new Date(o.date + 'T00:00:00Z').toISOString().slice(0, 10) !== o.date
    )
      throw Error('Неверная дата операции');
    if (
      o.type === 'debtOpening' &&
      ['openingInterest', 'openingFees'].some(
        (k) => !Number.isSafeInteger(o[k] ?? 0) || (o[k] ?? 0) < 0,
      )
    )
      throw Error('Проверьте начальные компоненты долга');
    if (
      o.type === 'adjustment' &&
      (![1, -1].includes(o.direction) || !o.title?.trim())
    )
      throw Error('Укажите направление и причину корректировки');
    if (
      o.type === 'opening' &&
      o.direction !== undefined &&
      ![1, -1].includes(o.direction)
    )
      throw Error('Некорректный начальный остаток');
    const account = s.accounts.find((a) => a.id === o.account),
      debt = s.debts.find((d) => d.id === o.debt);
    if (
      [
        'adjustment',
        'opening',
        'income',
        'expense',
        'refund',
        'transfer',
        'repayment',
      ].includes(o.type) &&
      !account
    )
      throw Error('Счёт не найден');
    if (
      [
        'debtOpening',
        'purchase',
        'creditRefund',
        'interest',
        'fees',
        'repayment',
      ].includes(o.type) &&
      !debt
    )
      throw Error('Долг не найден');
    if (
      ['purchase', 'creditRefund'].includes(o.type) &&
      debt?.type &&
      debt.type !== 'card'
    )
      throw Error('Покупки и возвраты доступны только для кредиток');
    if (
      o.type === 'transfer' &&
      (!s.accounts.some((a) => a.id === o.to) ||
        o.to === o.account ||
        (!o.legacyValuation &&
          (o.amount <= 0 ||
            (account?.currency ===
              s.accounts.find((a) => a.id === o.to)?.currency &&
              o.received !== o.amount))) ||
        !Number.isSafeInteger(o.received) ||
        o.received <= 0)
    )
      throw Error('Проверьте перевод');
    if (
      o.type === 'repayment' &&
      (['principal', 'interest', 'fees', 'cash'].some(
        (k) => !Number.isSafeInteger(o[k]) || o[k] < 0,
      ) ||
        !(
          (Number.isSafeInteger(o.cashRub) && o.cashRub >= 0) ||
          (o.cashRub === null &&
            (o.legacyValuation === true || missingCashRate))
        ) ||
        o.cash <= 0 ||
        o.amount <= 0 ||
        (!o.legacyValuation &&
          account?.currency === debt?.currency &&
          o.cash !== o.amount) ||
        o.principal + o.interest + o.fees !== o.amount)
    )
      throw Error('Распределение не совпадает с платежом');
  }
  if (!Array.isArray(s.obligations || []))
    throw Error('Неверные обязательства');
  if (
    new Set((s.obligations || []).map((x) => x.id)).size !==
    (s.obligations || []).length
  )
    throw Error('Повторяющийся период');
  for (const period of s.obligations || []) {
    if (
      !s.debts.some((d) => d.id === period.debt) ||
      !Number.isSafeInteger(period.amount) ||
      period.amount < 0 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(period.due) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(period.start) ||
      period.start > period.due ||
      [period.start, period.due].some(
        (date) =>
          !Number.isFinite(Date.parse(date)) ||
          new Date(date + 'T00:00:00Z').toISOString().slice(0, 10) !== date,
      )
    )
      throw Error('Проверьте обязательный платёж');
  }
  for (const o of s.operations) {
    if (
      o.obligation &&
      (o.type !== 'repayment' ||
        !(s.obligations || []).some(
          (p) =>
            p.id === o.obligation && p.debt === o.debt && o.date >= p.start,
        ))
    )
      throw Error('Платёж не соответствует периоду');
  }
  for (const period of s.obligations || []) {
    const paid = s.operations
      .filter((o) => o.type === 'repayment' && o.obligation === period.id)
      .reduce((n, o) => n + o.amount, 0);
    if (!Number.isSafeInteger(paid))
      throw Error('Превышен допустимый размер суммы');
  }
  const chronological = {
    ...s,
    operations: [...s.operations].sort(
      (a, b) => a.date.localeCompare(b.date) || a.order - b.order,
    ),
  };
  for (let i = 1; i <= chronological.operations.length; i++) {
    const b = balances({
      ...s,
      operations: chronological.operations.slice(0, i),
    });
    if (
      Object.values(b.accounts).some((n) => !Number.isSafeInteger(n)) ||
      ['income', 'expense', 'cashflow', 'adjustments'].some(
        (k) => !Number.isSafeInteger(b[k]),
      ) ||
      Object.values(b.debts).some(
        (d) =>
          Object.values(d).some((n) => !Number.isSafeInteger(n)) ||
          !Number.isSafeInteger(d.principal + d.interest + d.fees),
      )
    )
      throw Error('Превышен допустимый размер суммы в истории');
    for (const account of s.accounts) {
      if (account.allowNegative === false && b.accounts[account.id] < 0)
        throw Error(
          `Недостаточно средств: ${account.name}, после операции ${chronological.operations[i - 1].date}`,
        );
    }
    if (
      Object.values(b.debts).some(
        (d) => d.principal < 0 || d.interest < 0 || d.fees < 0,
      )
    )
      throw Error(
        'Операция создаёт отрицательную задолженность. Проверьте даты и распределение',
      );
  }
  const totals = balances(s);
  if (
    ['income', 'expense', 'cashflow', 'adjustments'].some(
      (k) => !Number.isSafeInteger(totals[k]),
    ) ||
    Object.values(totals.accounts).some((n) => !Number.isSafeInteger(n)) ||
    Object.values(totals.debts).some(
      (d) =>
        Object.values(d).some((n) => !Number.isSafeInteger(n)) ||
        !Number.isSafeInteger(d.principal + d.interest + d.fees),
    )
  )
    throw Error('Превышен допустимый размер суммы');
  return s;
}
export function validDate(date) {
  return (
    typeof date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(Date.parse(date)) &&
    new Date(date + 'T00:00:00Z').toISOString().slice(0, 10) === date
  );
}
function validateEntry(operation, previous) {
  if (!validDate(operation.date)) throw Error('Неверная дата операции');
  if (
    (!previous || operation.date !== previous.date) &&
    operation.date > new Date().toLocaleDateString('en-CA')
  )
    throw Error('Будущая дата недоступна для фактической операции');
  if (
    !['opening', 'debtOpening'].includes(operation.type) &&
    operation.amount <= 0 &&
    (!previous ||
      operation.amount !== previous.amount ||
      operation.type !== previous.type)
  )
    throw Error('Сумма операции должна быть больше нуля');
}
export function categoryForOperation(state, category, previous) {
  if (!category || category === previous?.category) return category || '';
  const selected = state.categories.find((c) => c.id === category);
  if (!selected) throw Error('Категория не найдена');
  if (selected.archived) throw Error('Выберите активную категорию');
  return category;
}
function validateTarget(state, operation, previous) {
  categoryForOperation(state, operation.category, previous);
  const key =
    operation.type === 'opening'
      ? 'account'
      : operation.type === 'debtOpening'
        ? 'debt'
        : null;
  if (
    key &&
    (!previous ||
      previous.type !== operation.type ||
      previous[key] !== operation[key]) &&
    state.operations.some(
      (o) =>
        o.id !== previous?.id &&
        o.type === operation.type &&
        o[key] === operation[key],
    )
  )
    throw Error(
      'Начальный остаток уже есть. Исправьте существующую начальную запись.',
    );
}
export function add(s, o, { historicalEdit = false } = {}) {
  if (!historicalEdit) {
    validateEntry({ date: new Date().toLocaleDateString('en-CA'), ...o });
    validateTarget(s, o);
    if (
      [o.account, o.to]
        .filter(Boolean)
        .some((id) => s.accounts.find((a) => a.id === id)?.archived)
    )
      throw Error('Счёт в архиве. Сначала восстановите его.');
  }
  if (!historicalEdit && s.debts.find((d) => d.id === o.debt)?.archived)
    throw Error('Долг в архиве');
  const debtType = [
    'debtOpening',
    'purchase',
    'creditRefund',
    'interest',
    'fees',
    'repayment',
  ].includes(o.type);
  const currency =
    (debtType
      ? s.debts.find((d) => d.id === o.debt)?.currency
      : s.accounts.find((a) => a.id === o.account)?.currency) || 'RUB';
  return validate({
    ...s,
    operations: [
      ...s.operations,
      {
        id: id(),
        date: new Date().toLocaleDateString('en-CA'),
        order: s.operations.reduce(
          (latest, item) => Math.max(latest, (item.order || 0) + 1),
          Date.now(),
        ),
        ...o,
        rub: rub(valuationAmount(o), currency, s),
        rateToRub: s.rates[currency],
        ...(o.type === 'repayment'
          ? {
              cashRub: rub(
                o.cash,
                s.accounts.find((a) => a.id === o.account)?.currency,
                s,
              ),
              cashRateToRub:
                s.rates[s.accounts.find((a) => a.id === o.account)?.currency],
            }
          : {}),
      },
    ],
  });
}
export function migrate(legacy) {
  const s = empty();
  s.pending = [
    ...(legacy.transactions || []).map((x) => ({
      kind: 'transaction',
      source: x,
    })),
    ...(legacy.debts || []).map((x) => ({ kind: 'debt', source: x })),
  ];
  return s;
}
export function minimum(d, b) {
  const total = b.principal + b.interest + b.fees;
  return Math.min(
    total,
    d.minimumMode === 'none'
      ? 0
      : d.minimumMode === 'percent'
        ? percentage(total, d.minimum)
        : minor(d.minimum || '0'),
  );
}

export function revise(state, operationId, changes) {
  const previous = state.operations.find(
    (operation) => operation.id === operationId,
  );
  if (!previous) throw Error('Операция не найдена');
  const operation = {
    ...previous,
    ...changes,
    id: previous.id,
    order: previous.order,
  };
  validateEntry(operation, previous);
  for (const key of ['account', 'to'])
    if (
      operation[key] !== previous[key] &&
      state.accounts.find((a) => a.id === operation[key])?.archived
    )
      throw Error('Выберите активный счёт');
  if (
    operation.debt !== previous.debt &&
    state.debts.find((d) => d.id === operation.debt)?.archived
  )
    throw Error('Выберите активный долг');
  if (operation.type !== previous.type) {
    if (operation.type !== 'transfer') {
      delete operation.to;
      delete operation.received;
    }
    if (operation.type !== 'repayment')
      for (const key of [
        'cash',
        'cashRub',
        'cashRateToRub',
        'principal',
        'interest',
        'fees',
        'obligation',
      ])
        delete operation[key];
    if (
      ![
        'opening',
        'income',
        'expense',
        'refund',
        'transfer',
        'repayment',
        'adjustment',
      ].includes(operation.type)
    )
      delete operation.account;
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
      delete operation.debt;
    if (!['opening', 'adjustment'].includes(operation.type))
      delete operation.direction;
    if (operation.type !== 'debtOpening') {
      delete operation.openingInterest;
      delete operation.openingFees;
    }
  }
  validateTarget(state, operation, previous);
  const sameValuation =
    ['type', 'date', 'amount', 'openingInterest', 'openingFees'].every(
      (key) => previous[key] === operation[key],
    ) &&
    ['account', 'debt'].every(
      (key) => (previous[key] || '') === (operation[key] || ''),
    );
  if (
    operation.type === 'repayment' &&
    (operation.amount !== previous.amount ||
      operation.cash !== previous.cash) &&
    state.accounts.find((a) => a.id === operation.account)?.currency ===
      state.debts.find((d) => d.id === operation.debt)?.currency &&
    operation.cash !== operation.amount
  )
    throw Error('В одной валюте сумма списания должна совпадать с погашением');
  if (operation.type === 'repayment') {
    const sameCash =
      previous.type === 'repayment' &&
      previous.account === operation.account &&
      previous.cash === operation.cash &&
      previous.date === operation.date;
    if (!sameCash)
      operation.cashRateToRub =
        state.rates[
          state.accounts.find((a) => a.id === operation.account)?.currency
        ];
    operation.cashRub = sameCash
      ? previous.cashRub
      : rub(
          operation.cash,
          state.accounts.find((account) => account.id === operation.account)
            ?.currency,
          state,
        );
  }
  if (sameValuation) {
    operation.rub = previous.rub;
    return validate({
      ...state,
      operations: state.operations.map((item) =>
        item.id === operationId ? operation : item,
      ),
    });
  }
  const result = add(
    {
      ...state,
      operations: state.operations.filter((item) => item.id !== operationId),
    },
    operation,
    { historicalEdit: true },
  );
  if (
    operation.type === 'repayment' &&
    previous.account === operation.account &&
    previous.cash === operation.cash &&
    previous.date === operation.date
  ) {
    const saved = result.operations.at(-1);
    saved.cashRub = previous.cashRub;
    saved.cashRateToRub = previous.cashRateToRub;
    saved.legacyValuation = previous.legacyValuation;
  }
  return validate(result);
}

export function percentage(amount, value) {
  const rate = decimalText(value);
  if (!/^\d+(\.\d{1,4})?$/.test(rate)) throw Error('Некорректный процент');
  const [whole, fraction = ''] = rate.split('.'),
    scale = 10n ** BigInt(fraction.length) * 100n;
  const result = Number(
    (BigInt(amount) * BigInt(whole + fraction) + scale / 2n) / scale,
  );
  if (!Number.isSafeInteger(result))
    throw Error('Слишком большой процент или сумма');
  return result;
}
export function operationCurrency(state, o) {
  return [
    'debtOpening',
    'purchase',
    'creditRefund',
    'interest',
    'fees',
    'repayment',
  ].includes(o.type)
    ? state.debts.find((d) => d.id === o.debt)?.currency
    : state.accounts.find((a) => a.id === o.account)?.currency;
}
export function upgradeFinance(state) {
  if ([3, 4].includes(state.version)) return state;
  if (state.version !== 2) throw Error('Неверная версия финансов');
  if (state.rates?.USD !== '1')
    throw Error('Неверный базовый курс старой версии');
  const rates = { RUB: '1' };
  if (state.rates?.RUB) {
    for (const [currency, value] of Object.entries(state.rates))
      rates[currency] = divideDecimal(value, state.rates.RUB);
  }
  const next = {
    ...state,
    version: 3,
    baseCurrency: 'RUB',
    rates,
    obligations: [],
    migration: {
      from: 2,
      at: new Date().toISOString(),
      historicalRatesMissing: true,
    },
    operations: state.operations.map((o) => {
      const currency = operationCurrency(state, o),
        cashCurrency = state.accounts.find((a) => a.id === o.account)?.currency;
      return {
        ...o,
        legacyValuation: true,
        rub:
          currency === 'RUB' || valuationAmount(o) === 0
            ? valuationAmount(o)
            : null,
        ...(o.type === 'repayment'
          ? { cashRub: cashCurrency === 'RUB' ? o.cash : null }
          : {}),
      };
    }),
  };
  return validate(next);
}
export function valueHistorical(state, operationId, rate, cashRate) {
  const o = state.operations.find((o) => o.id === operationId);
  if (!o || !o.legacyValuation) throw Error('Историческая операция не найдена');
  const currency = operationCurrency(state, o),
    valuation = {
      ...state,
      rates: { ...state.rates, [currency]: String(rate) },
    };
  if (currency === 'RUB' && String(rate) !== '1')
    throw Error('Курс RUB должен быть 1');
  const updated = {
    ...o,
    rub: rub(valuationAmount(o), currency, valuation),
    rateToRub: String(rate),
    valuationSource: 'manual-historical',
  };
  if (o.type === 'repayment') {
    const cashCurrency = state.accounts.find(
      (a) => a.id === o.account,
    )?.currency;
    const selected =
      cashCurrency === currency
        ? rate
        : cashCurrency === 'RUB'
          ? '1'
          : cashRate;
    updated.cashRub = rub(o.cash, cashCurrency, {
      ...state,
      rates: { ...state.rates, [cashCurrency]: String(selected) },
    });
    updated.cashRateToRub = String(selected);
  }
  return validate({
    ...state,
    operations: state.operations.map((item) =>
      item.id === o.id ? updated : item,
    ),
  });
}

export function currentTotals(state) {
  const b = balances(state);
  const sum = (items, get) => {
    let n = 0n;
    try {
      for (const item of items)
        n += BigInt(rub(get(item), item.currency, state));
      const total = Number(n);
      if (!Number.isSafeInteger(total)) throw Error('Слишком большая сумма');
      return total;
    } catch {
      return null;
    }
  };
  const assets = sum(state.accounts, (a) => b.accounts[a.id]),
    liabilities = sum(
      state.debts,
      (d) =>
        b.debts[d.id].principal + b.debts[d.id].interest + b.debts[d.id].fees,
    );
  return {
    assets,
    liabilities,
    net: safeDifference(assets, liabilities),
  };
}

export function valuationAmount(operation) {
  const value =
    operation.amount +
    (operation.type === 'debtOpening'
      ? (operation.openingInterest || 0) + (operation.openingFees || 0)
      : 0);
  if (!Number.isSafeInteger(value))
    throw Error('Превышен допустимый размер суммы');
  return value;
}

export function safeDifference(left, right) {
  if (left === null || right === null) return null;
  const result = Number(BigInt(left) - BigInt(right));
  return Number.isSafeInteger(result) ? result : null;
}
