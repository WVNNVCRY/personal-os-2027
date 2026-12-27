import 'fake-indexeddb/auto';
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import Dexie from 'dexie';
import { db } from '../src/storage/database.js';
import { startup } from '../src/storage/startup.js';
import { appKey, financeV2, legacyApp } from './fixtures/r02.js';
import { mutate, snapshot } from '../src/finance/store.js';
import { empty, validate } from '../src/finance/core.js';
import { emptySport } from '../src/sport/core.js';

const locks = {
  request(name, options, run) {
    assert.equal(name, 'personal-os-2027:data');
    assert.equal(options.mode, 'exclusive');
    return run();
  },
};
let raw = null;
const storage = {
  getItem(key) {
    assert.equal(key, appKey);
    return raw;
  },
  setItem(key, value) {
    assert.equal(key, appKey);
    raw = value;
  },
};
const start = (options = {}) => {
  let starting = true;
  const manager = {
    request(name, options, run) {
      if (starting) {
        starting = false;
        return locks.request(name, options, run);
      }
      assert.equal(name, 'personal-os-2027:data');
      assert.equal(options.mode, 'shared');
      return run();
    },
  };
  return startup({ storage, locks: manager, initial: legacyApp(), ...options });
};
afterEach(async () => {
  raw = null;
  await db.delete();
});

test('A-02 first start, repeat and missing records', async () => {
  const app = await start();
  assert.equal(app.revision, 0);
  assert.deepEqual(await start(), app);
  await db.sport.delete('main');
  await assert.rejects(start());
  assert.equal(await db.sport.count(), 0);
});
test('A-07 v2 schema preserves a v3 snapshot without rewriting its rates', async () => {
  const old = new Dexie(db.name);
  old.version(2).stores({ state: 'id' });
  await old.open();
  const data = {
    ...empty(),
    rates: { RUB: '1', USD: '95' },
    pending: [{ kind: 'transaction', source: { amount: 45 } }],
  };
  await old.state.add({ id: 'main', data });
  old.close();
  raw = JSON.stringify(legacyApp());
  await start();
  assert.deepEqual(await snapshot(), data);
  assert.equal((await db.sport.get('main')).revision, 0);
});
test('A-02 a missing finance or control row never seeds a replacement', async () => {
  await start();
  const before = raw;
  await db.state.delete('main');
  await assert.rejects(start());
  await assert.rejects(mutate((s) => s));
  assert.equal(await db.state.count(), 0);
  await db.meta.delete('control');
  await assert.rejects(start());
  assert.equal(await db.meta.count(), 0);
  assert.equal(raw, before);
});
test('A-07 legacy rows survive upgrade and reopen', async () => {
  const old = new Dexie(db.name);
  old.version(3).stores({ state: 'id', sport: 'id' });
  await old.open();
  await old.state.add({ id: 'main', data: financeV2() });
  await old.sport.add({ id: 'main', data: emptySport() });
  old.close();
  raw = JSON.stringify(legacyApp());
  const app = await start();
  const before = await db.state.get('main');
  assert.equal(before.data.operations[0].usd, 10000);
  assert.equal(before.revision, 0);
  assert.equal((await db.meta.get('control')).resetId, app.resetId);
  db.close();
  assert.deepEqual(await start(), app);
  assert.deepEqual(await db.state.get('main'), before);
});

test('A-02 inaccessible, invalid and unknown data never trigger a reset', async () => {
  await assert.rejects(start({ locks: null }));
  assert.equal(db.isOpen(), false);
  await assert.rejects(
    start({
      storage: {
        getItem() {
          throw Error('denied');
        },
      },
    }),
    /denied/,
  );
  for (raw of [
    '',
    'null',
    '{}',
    '[]',
    '{',
    '{"schemaVersion":9}',
    '{"tasks":false}',
    '{"habitTrackers":[{}]}',
  ]) {
    const before = raw;
    await assert.rejects(start());
    assert.equal(raw, before);
    await assert.rejects(mutate((s) => s));
    assert.equal(await db.state.count(), 0);
  }
});
test('A-02 quota failure rolls back bootstrap and preserves the source', async () => {
  raw = JSON.stringify(legacyApp());
  const before = raw;
  await assert.rejects(
    start({
      storage: {
        ...storage,
        setItem() {
          throw Error('quota');
        },
      },
    }),
    /quota/,
  );
  assert.equal(raw, before);
  assert.equal(await db.state.count(), 0);
  assert.equal((await db.meta.get('control')).phase, 'fresh');
  await start();
});
test('A-02 missing key, incompatible generation and invalid revisions block writes', async () => {
  const app = await start();
  const row = await db.state.get('main');
  for (raw of [
    null,
    JSON.stringify({ ...app, resetId: 'other' }),
    JSON.stringify({ ...app, revision: -1 }),
    JSON.stringify({ ...app, schemaVersion: 2 }),
  ]) {
    await assert.rejects(start());
    await assert.rejects(mutate((s) => s));
    assert.deepEqual(await db.state.get('main'), row);
  }
});
test('A-02 pending precedes even reading the key and remains for R05', async () => {
  await start();
  const pending = { operationId: 'replace' };
  await db.meta.update('control', { pending });
  let seen;
  await assert.rejects(
    start({
      recover: (value) => {
        seen = value;
      },
      storage: {
        getItem() {
          assert.fail();
        },
      },
    }),
    /восстановление/,
  );
  assert.deepEqual(seen, pending);
  await assert.rejects(snapshot());
  await assert.rejects(mutate((s) => s));
  assert.deepEqual((await db.meta.get('control')).pending, pending);
});
test('F-05/07 v4 missing valuation is distinct from confirmed zero, v3 stays strict', async () => {
  await start();
  const state = {
    ...empty(),
    accounts: financeV2().accounts,
    operations: [{ ...financeV2().operations[0], rub: null }],
  };
  assert.throws(() => validate(state));
  await mutate(() => ({ ...state, version: 4 }));
  db.close();
  await start();
  assert.deepEqual(await snapshot(), { ...state, version: 4 });
  await mutate((s) => {
    s.operations[0].rub = 0;
    return s;
  });
  db.close();
  await start();
  assert.equal((await snapshot()).operations[0].rub, 0);
});
test('A-07 invalid sport aborts the entire v3 upgrade', async () => {
  const old = new Dexie(db.name);
  old.version(3).stores({ state: 'id', sport: 'id' });
  await old.open();
  const row = { id: 'main', data: financeV2() };
  await old.state.add(row);
  await old.sport.add({ id: 'main', data: { version: 99 } });
  old.close();
  raw = JSON.stringify(legacyApp());
  await assert.rejects(start());
  await old.open();
  assert.equal(old.verno, 3);
  assert.deepEqual(await old.state.get('main'), row);
  old.close();
});

test('A-07 v1 → v4 converts finance once and imports legacy runs', async () => {
  const old = new Dexie(db.name);
  old.version(1).stores({ state: 'id' });
  await old.open();
  await old.state.add({ id: 'main', data: financeV2() });
  old.close();
  raw = JSON.stringify({
    ...legacyApp(),
    runs: [{ id: 'one', kind: 'Бег', km: 5, minutes: 25 }],
  });
  await start();
  assert.equal(db.verno, 4);
  assert.equal((await snapshot()).operations[0].rub, null);
  const sport = await db.sport.get('main');
  assert.equal(sport.data.workouts.length, 1);
  db.close();
  await start();
  assert.deepEqual(await db.sport.get('main'), sport);
});
test('F-05/07 RUB 300 without USD survives unchanged alongside a v2 valuation', async () => {
  await start();
  const row = financeV2().operations[0];
  const fact = {
    id: 'expense',
    account: 'rub',
    amount: 30000,
    type: 'expense',
    rub: 30000,
    usd: null,
    date: '2026-01-02',
    order: 2,
    title: 'Synthetic',
  };
  const state = {
    ...empty(),
    version: 4,
    accounts: [
      ...financeV2().accounts,
      { ...financeV2().accounts[0], id: 'rub', currency: 'RUB' },
    ],
    operations: [{ ...row, rub: null, legacyValuation: true }, fact],
  };
  await mutate(() => state);
  db.close();
  await start();
  assert.deepEqual((await snapshot()).operations, state.operations);
  await assert.rejects(
    mutate((s) => {
      s.operations[1].usd = -1;
      return s;
    }),
  );
  await assert.rejects(
    mutate((s) => {
      s.operations[1].rub = null;
      return s;
    }),
  );
  assert.deepEqual(await snapshot(), state);
});
test('A-02 a versioned key cannot seed a lost database', async () => {
  await start();
  const before = raw;
  await db.delete();
  await assert.rejects(start());
  assert.equal(raw, before);
  assert.equal(await db.state.count(), 0);
});
test('A-02 reset and regular saves preserve readable envelopes', async () => {
  const app = await start();
  const { resetLocalData } = await import('../src/storage/reset.js');
  await mutate((s) => s);
  const replacement = { ...app, resetId: 'new' };
  await resetLocalData(replacement, storage, { locks });
  db.close();
  assert.deepEqual(await start(), replacement);
  assert.equal((await db.sport.get('main')).revision, 0);
});
test('Checkpoint 02: legacy replay, missing rates and target history survive restore and restart', async () => {
  const { balances } = await import('../src/finance/core.js');
  const { saveHabit, targetOn } = await import('../src/habits/core.js');
  const { restoreLocalData, resetLocalData } =
    await import('../src/storage/reset.js');
  const habit = {
    id: 'repeat',
    version: 1,
    type: 'repeat',
    name: 'Test',
    note: '',
    target: 2,
    logs: { '2026-03-08': 2 },
  };
  const history = saveHabit(
    [habit],
    { ...habit, target: 4 },
    habit.id,
    new Date(2026, 2, 8, 12),
  );
  const app = {
    ...legacyApp(),
    habitTrackers: [habit, { ...history[0], id: 'changed' }],
  };
  const finance = financeV2();
  finance.accounts[0].allowNegative = false;
  finance.operations.unshift({
    ...finance.operations[0],
    id: 'out',
    type: 'expense',
    amount: 300,
    usd: 300,
    order: 2,
  });
  const old = new Dexie(db.name);
  old.version(1).stores({ state: 'id' });
  await old.state.add({ id: 'main', data: finance });
  old.close();
  raw = JSON.stringify(app);
  const loaded = await start();
  assert.deepEqual(loaded.habitTrackers, app.habitTrackers);
  assert.deepEqual(history[0].targetHistory, [
    { from: '2026-03-09', target: 4 },
  ]);
  assert.equal(targetOn(history[0], '2026-03-08'), 2);
  assert.equal(targetOn(history[0], '2026-03-09'), 4);
  const migrated = await snapshot();
  assert.equal(balances(migrated).accounts['usd-account'], 9700);
  assert.equal(balances(migrated).unvalued, 2);
  assert.deepEqual(
    migrated.operations.map(({ id, order, amount, usd, rub }) => [
      id,
      order,
      amount,
      usd,
      rub,
    ]),
    [
      ['out', 2, 300, 300, null],
      ['old-income', 1, 10000, 10000, null],
    ],
  );
  const saved = await mutate((s) => {
    s.version = 4;
    const [expense, income] = s.operations;
    delete expense.legacyValuation;
    income.rub = 0;
    return s;
  });
  assert.equal(balances(saved).unvalued, 1);
  await assert.rejects(
    mutate((s) => {
      s.operations[0].order = 1;
      return s;
    }),
    /порядок/,
  );
  const sport = (await db.sport.get('main')).data;
  await resetLocalData(
    { ...loaded, habitTrackers: [], resetId: 'reset' },
    storage,
    { locks },
  );
  db.close();
  assert.deepEqual((await start()).habitTrackers, []);
  const original = structuredClone(loaded);
  await restoreLocalData(loaded, saved, sport, storage, { locks });
  assert.notEqual(loaded.resetId, original.resetId);
  assert.deepEqual(loaded, {
    ...original,
    resetId: loaded.resetId,
    lastOperationId: loaded.lastOperationId,
  });
  db.close();
  assert.deepEqual(await start(), loaded);
  assert.deepEqual(await snapshot(), saved);
});

test('A-07 stale connection closes and rejects further commands', async () => {
  await start();
  const newer = new Dexie(db.name);
  newer.version(5).stores({ extra: 'id' });
  await newer.open();
  try {
    assert.equal(db.isOpen(), false);
    await assert.rejects(mutate((s) => s));
  } finally {
    newer.close();
  }
});
