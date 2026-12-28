import { db } from '../../src/storage/database.js';
import { legacyApp } from './r02.js';
import { startup } from '../../src/storage/startup.js';
import { draftOwner } from '../../src/storage/drafts.js';
import { read, execute } from '../../src/storage/protocol.js';
import { createHabits } from '../../src/habits/api.js';
import { saveHabit } from '../../src/habits/core.js';
import { createFinance } from '../../src/finance/api.js';
import { saveAccount } from '../../src/finance/accounts.js';
import { saveDebt, repay } from '../../src/finance/debts.js';
import { balances } from '../../src/finance/core.js';

export const initial = {
  ...legacyApp(),
  theme: 'light',
  habitTrackers: [
    ...saveHabit([], { name: 'Repeat', type: 'repeat', target: 2 }),
    ...saveHabit([], { name: 'Quit', type: 'quit', start: '2025-01-01T10:00' }),
  ],
};

export function openProfile(environment) {
  return startup({ initial, ...environment });
}
export async function prepare(type, environment) {
  await openProfile(environment);
  const area = type === 'payment' ? 'finance' : 'app';
  if (area === 'finance') {
    const current = await read(area);
    const common = { currency: 'RUB', date: '2026-01-01' };
    const account = saveAccount(current.data, {
      ...common,
      name: 'Cash',
      type: 'Банковский счёт',
      balance: '10000',
    });
    const data = saveDebt(account, {
      ...common,
      name: 'Debt',
      type: 'card',
      balance: '1000',
      openingInterest: '0',
      openingFees: '0',
      rate: '12',
      ratePeriod: 'year',
      minimumMode: 'fixed',
      minimum: '125',
      paymentDay: '31',
      limit: '2000',
    });
    const result = await execute(
      area,
      { operationId: 'seed', base: current.version },
      () => ({ data }),
    );
    if (result.status !== 'committed') throw Error('seed failed');
  }
  const { version: base, data } = await read(area);
  const payload =
    area === 'finance'
      ? {
          account: data.accounts[0].id,
          date: '2026-01-03',
          amount: '125',
          principal: '125',
          interest: '0',
          fees: '0',
          cash: '125',
        }
      : {
          id: data.habitTrackers[type === 'mark' ? 0 : 1].id,
          now: Date.now(),
          ...(type === 'mark' ? { delta: 1 } : {}),
        };
  return { base, type, payload };
}

export function form(type, reply = async (send) => send()) {
  const handlers = {
    commands: {
      payment: (data, fields) => repay(data, data.debts[0].id, fields),
    },
  };
  const finance = type === 'payment';
  const factory = finance ? createFinance : createHabits;
  return draftOwner(type, finance ? 'finance' : 'app', (repo) => {
    const api = factory(repo, finance ? handlers : undefined);
    return { execute: (request) => reply(() => api.execute(request)) };
  });
}

export async function facts(type) {
  const { data, operationId, version } = await read(
    type === 'payment' ? 'finance' : 'app',
  );
  const count =
    type === 'payment'
      ? (0 - balances(data).cashflow) / 12500
      : type === 'restart'
        ? data.habitTrackers[1].attempts.length
        : Object.values(data.habitTrackers[0].logs).reduce((a, b) => a + b, 0);
  return { count, operationId, version };
}

export const receipt = () => db.drafts.toCollection().first();
export async function advanceRow(type) {
  const area = type === 'payment' ? 'finance' : 'app';
  const { version: base } = await read(area);
  const result = await execute(
    area,
    { operationId: 'later', base },
    (data) => ({ data }),
  );
  if (result.status !== 'committed') throw Error('Advance failed');
}
