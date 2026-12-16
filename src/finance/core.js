export const empty = () => ({
  version: 2,
  accounts: [],
  debts: [],
  categories: [],
  operations: [],
  rates: { USD: '1' },
  pending: [],
});
export const id = () => crypto.randomUUID();
export function minor(value) {
  value = String(value).trim().replace(',', '.');
  if (!/^-?\d+(\.\d{1,2})?$/.test(String(value)))
    throw Error('Введите сумму с точностью до цента');
  const [a, b = ''] = String(value).replace('-', '').split('.');
  const n = Number(a) * 100 + Number(b.padEnd(2, '0'));
  if (!Number.isSafeInteger(n)) throw Error('Слишком большая сумма');
  return String(value).startsWith('-') ? -n : n;
}
export function usd(n, c, s) {
  const r = String(s.rates[c] || '');
  if (!/^\d+(\.\d{1,8})?$/.test(r) || Number(r) <= 0)
    throw Error('Укажите курс ' + c + ' к USD');
  const [a, b = ''] = r.split('.');
  const scale = 10n ** BigInt(b.length);
  const product = BigInt(n) * BigInt(a + b);
  return Number((product + (product < 0n ? -scale / 2n : scale / 2n)) / scale);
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
    const u = o.usd;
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
        cashflow -= o.cashUsd;
        break;
      default:
        throw Error('Неизвестный тип операции');
    }
  }
  return { accounts, debts, income, expense, cashflow, adjustments };
}
export function validate(s) {
  if (s.rates?.USD !== '1') throw Error('Базовый курс USD должен быть 1');
  if (s.version !== 2) throw Error('Неверная версия');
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
    if (
      !Number.isSafeInteger(o.amount) ||
      o.amount < 0 ||
      !Number.isSafeInteger(o.usd) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(o.date)
    )
      throw Error('Некорректная операция');
    for (const a of [...s.accounts, ...s.debts]) usd(0, a.currency, s);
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
        !Number.isSafeInteger(o.received) ||
        o.received <= 0)
    )
      throw Error('Проверьте перевод');
    if (
      o.type === 'repayment' &&
      (['principal', 'interest', 'fees', 'cash', 'cashUsd'].some(
        (k) => !Number.isSafeInteger(o[k]) || o[k] < 0,
      ) ||
        o.cash <= 0 ||
        o.principal + o.interest + o.fees !== o.amount)
    )
      throw Error('Распределение не совпадает с платежом');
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
    Object.values(totals.accounts).some((n) => !Number.isSafeInteger(n)) ||
    Object.values(totals.debts).some((d) =>
      Object.values(d).some((n) => !Number.isSafeInteger(n)),
    )
  )
    throw Error('Превышен допустимый размер суммы');
  return s;
}
export function add(s, o) {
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
      : s.accounts.find((a) => a.id === o.account)?.currency) || 'USD';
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
        usd: usd(o.amount, currency, s),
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
    d.minimumMode === 'percent'
      ? Math.round((total * Number(d.minimum)) / 100)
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
  const sameValuation =
    ['type', 'date', 'amount'].every(
      (key) => previous[key] === operation[key],
    ) &&
    ['account', 'debt'].every(
      (key) => (previous[key] || '') === (operation[key] || ''),
    );
  if (operation.type === 'repayment') {
    const sameCash =
      previous.type === 'repayment' &&
      previous.account === operation.account &&
      previous.cash === operation.cash &&
      previous.date === operation.date;
    operation.cashUsd = sameCash
      ? previous.cashUsd
      : usd(
          operation.cash,
          state.accounts.find((account) => account.id === operation.account)
            ?.currency,
          state,
        );
  }
  if (sameValuation) {
    operation.usd = previous.usd;
    return validate({
      ...state,
      operations: state.operations.map((item) =>
        item.id === operationId ? operation : item,
      ),
    });
  }
  return add(
    {
      ...state,
      operations: state.operations.filter((item) => item.id !== operationId),
    },
    operation,
  );
}
