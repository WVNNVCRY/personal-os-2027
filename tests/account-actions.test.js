import { test } from 'node:test';
import assert from 'node:assert/strict';
import { empty, add, balances, revise } from '../src/finance/core.js';
import {
  saveAccount,
  reconcile,
  archiveAccount,
  accountActionReason,
  journalEntry,
  accountMovement,
} from '../src/finance/accounts.js';
const create = (
  state = empty(),
  name = 'Основной',
  currency = 'RUB',
  balance = '1000',
) =>
  saveAccount(state, {
    name,
    type: 'Наличные',
    currency,
    balance,
    date: '2026-01-01',
  });
test('new facts reject zero and future dates; unchanged legacy facts remain editable', () => {
  const s = create(),
    account = s.accounts[0].id;
  for (const type of ['income', 'expense', 'refund'])
    assert.throws(
      () => add(s, { type, account, amount: 0, date: '2026-01-02' }),
      /больше нуля/,
    );
  assert.throws(
    () => add(s, { type: 'income', account, amount: 100, date: '2099-01-01' }),
    /Будущая/,
  );
  assert.throws(
    () => add(s, { type: 'income', account, amount: 100, date: '2026-02-31' }),
    /дата/,
  );
  const legacy = {
    ...s,
    operations: [
      ...s.operations,
      {
        id: 'old',
        order: 2,
        type: 'income',
        account,
        amount: 0,
        rub: 0,
        date: '2099-01-01',
      },
    ],
  };
  assert.equal(
    revise(legacy, 'old', { title: 'Сохранить старую запись' }).operations.at(
      -1,
    ).date,
    '2099-01-01',
  );
  assert.throws(
    () => revise(legacy, 'old', { amount: 0, type: 'expense' }),
    /больше нуля/,
  );
});
test('reconciliation validates real dates and archived accounts cannot create fresh movements', () => {
  let s = create(),
    account = s.accounts[0].id;
  assert.throws(
    () => reconcile(s, account, '2026-02-31', '1000', '', false),
    /дату/,
  );
  s = archiveAccount(s, account);
  assert.throws(
    () => add(s, { type: 'income', account, amount: 100, date: '2026-01-02' }),
    /архив/,
  );
  assert.throws(
    () => reconcile(s, account, '2026-01-02', '900', 'расхождение', true),
    /восстановите/,
  );
  assert.equal(
    reconcile(s, account, '2026-01-02', '1000', '', false).reconciliations
      .length,
    1,
  );
});
test('actions expose reasons until there is another active account and an unpaid active debt', () => {
  let s = create(),
    a = s.accounts[0];
  assert.match(accountActionReason(s, a, 'transfer'), /второй/);
  assert.match(accountActionReason(s, a, 'repayment'), /долгов/);
  assert.equal(accountActionReason(s, a, 'opening'), '');
  assert.match(
    accountActionReason({ ...s, operations: [] }, a, 'opening'),
    /отсутствует/,
  );
  s = create(s, 'Второй');
  assert.equal(accountActionReason(s, a, 'transfer'), '');
  s.debts = [{ id: 'd', type: 'card', currency: 'RUB' }];
  s = add(s, {
    type: 'debtOpening',
    debt: 'd',
    amount: 10000,
    date: '2026-01-01',
  });
  assert.equal(accountActionReason(s, a, 'repayment'), '');
  s.debts[0].archived = true;
  assert.match(accountActionReason(s, a, 'repayment'), /долгов/);
});
test('account journal uses received native money and actual cash payment with frozen RUB valuation', () => {
  let s = create();
  s.rates.USD = '90';
  s = create(s, 'Доллары', 'USD', '100');
  const [r, u] = s.accounts;
  const transfer = {
    type: 'transfer',
    account: u.id,
    to: r.id,
    amount: 1000,
    received: 90000,
    rub: 90000,
  };
  assert.deepEqual(journalEntry(s, transfer, r.id), {
    amount: 90000,
    currency: 'RUB',
    rub: 90000,
    counterparty: 'Доллары → Основной',
  });
  s.debts = [{ id: 'd', name: 'Кредитка', currency: 'USD', type: 'card' }];
  const payment = {
    type: 'repayment',
    account: r.id,
    debt: 'd',
    amount: 1000,
    cash: 91000,
    rub: 90000,
    cashRub: 91000,
  };
  assert.equal(journalEntry(s, payment, r.id).amount, -91000);
  assert.equal(journalEntry(s, payment, r.id).rub, 91000);
  assert.equal(journalEntry(s, payment).currency, 'USD');
});
test('return is a reduction in expenses and changing transfer type removes obsolete incoming links', () => {
  let s = create();
  s = create(s, 'Другой');
  const [a, b] = s.accounts;
  s = add(s, {
    type: 'expense',
    account: a.id,
    amount: 5000,
    date: '2026-01-02',
  });
  s = add(s, {
    type: 'refund',
    account: a.id,
    amount: 2000,
    date: '2026-01-03',
  });
  assert.equal(balances(s).income, 0);
  assert.equal(balances(s).expense, 3000);
  assert.equal(balances(s).cashflow, -3000);
  s = add(s, {
    type: 'transfer',
    account: a.id,
    to: b.id,
    amount: 1000,
    received: 1000,
    date: '2026-01-04',
  });
  const operation = s.operations.at(-1);
  s = revise(s, operation.id, { type: 'expense' });
  const changed = s.operations.find((o) => o.id === operation.id);
  assert.equal(changed.to, undefined);
  assert.equal(changed.received, undefined);
  assert.equal(accountMovement(changed, b.id), null);
  assert.equal(journalEntry(s, changed).amount, -1000);
});
