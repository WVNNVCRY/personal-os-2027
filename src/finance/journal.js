import { validDate, operationCurrency } from './core.js';
import { accountMovement } from './accounts.js';
import { debtMovement } from './debts.js';
import { operationLabels } from './operation-labels.js';
export const emptyFilters = () => ({
  account: '',
  debt: '',
  type: '',
  category: '',
  currency: '',
  from: '',
  to: '',
  search: '',
});
export function monthFilters(date = new Date(), offset = 0) {
  const year = date.getFullYear(),
    month = date.getMonth() + offset;
  const format = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return {
    ...emptyFilters(),
    from: format(new Date(year, month, 1)),
    to: format(new Date(year, month + 1, 0)),
  };
}
const normalize = (text) =>
  String(text ?? '')
    .toLocaleLowerCase('ru')
    .replaceAll('ё', 'е')
    .trim();
export function filterError(filters) {
  if (
    (filters.from && !validDate(filters.from)) ||
    (filters.to && !validDate(filters.to))
  )
    return 'Укажите существующие даты фильтра';
  return filters.from && filters.to && filters.from > filters.to
    ? 'Начало периода не может быть позже конца'
    : '';
}
export function queryJournal(state, filters, accountId) {
  if (filterError(filters)) return [];
  const account = accountId || filters.account;
  const words = normalize(filters.search).split(/\s+/).filter(Boolean);
  return state.operations
    .filter((o) => {
      if (account && accountMovement(o, account) === null) return false;
      if (filters.debt && (o.debt !== filters.debt || debtMovement(o) === null))
        return false;
      if (filters.type && o.type !== filters.type) return false;
      if (
        filters.category === '__none'
          ? !!o.category
          : filters.category && o.category !== filters.category
      )
        return false;
      if (
        (filters.from && o.date < filters.from) ||
        (filters.to && o.date > filters.to)
      )
        return false;
      const currency = account
        ? state.accounts.find((a) => a.id === account)?.currency
        : operationCurrency(state, o);
      if (filters.currency && filters.currency !== currency) return false;
      const text = normalize(
        [
          o.title,
          o.date,
          o.type,
          operationLabels[o.type],
          currency,
          state.accounts.find((a) => a.id === o.account)?.name,
          state.accounts.find((a) => a.id === o.to)?.name,
          state.debts.find((d) => d.id === o.debt)?.name,
          state.categories.find((c) => c.id === o.category)?.name,
        ].join(' '),
      );
      return words.every((word) => text.includes(word));
    })
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        (b.order || 0) - (a.order || 0) ||
        String(a.id).localeCompare(String(b.id)),
    );
}
