import { boot, locks } from './fixtures/r05.js';
import 'fake-indexeddb/auto';
import {
  inspectFinance as snapshot,
  initialize,
} from './fixtures/pre-start.js';
import { restoreLocalData } from '../src/storage/reset.js';
import { migrateRuns } from '../src/sport/core.js';
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { db } from '../src/finance/store.js';
import { balances, empty } from '../src/finance/core.js';
import {
  backupV2,
  seedLegacy,
  appKey,
  database,
  legacyApp,
  financeV2,
} from './fixtures/r02.js';

afterEach(async () => {
  db.close();
  await db.delete();
});
function memoryStorage() {
  const storage = new Map();
  return {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  };
}
test('R02 A9 P0-01 F-10: missing historical RUB vs confirmed zero', async () => {
  const local = memoryStorage();
  assert.equal(database, db.name);
  await seedLegacy(
    { key: appKey, app: legacyApp(), name: database, finance: financeV2() },
    local,
  );
  const app = JSON.parse(local.getItem(appKey));
  await initialize(app);
  db.close();
  await db.open();
  const state = await snapshot();
  assert.equal(state.operations[0].rub, null);
  assert.equal(state.operations[0].usd, 10000);
  const result = balances(state);
  assert.equal(result.accounts['usd-account'], 10000);
  assert.equal(result.unvalued, 1);
  assert.equal(balances(empty()).income, 0);
  assert.equal(result.income, process.env.R02_STRICT === '1' ? null : 0);
});

test('R02 A9 P0-02 R-02: restore adapter commits both stores and app key on invocation', async () => {
  const storage = memoryStorage();
  await db.open();
  await boot(storage);
  const before = await snapshot();
  const copy = backupV2();
  const { app, finance } = JSON.parse(JSON.stringify(copy));
  await restoreLocalData(app, finance, migrateRuns(app.runs), storage, {
    locks,
  });
  assert.notEqual(app.resetId, copy.app.resetId);
  assert.deepEqual(JSON.parse(storage.getItem(appKey)), {
    ...copy.app,
    resetId: app.resetId,
    schemaVersion: 1,
    revision: 0,
    lastOperationId: app.lastOperationId,
  });
  assert.deepEqual((await db.sport.get('main')).data, migrateRuns([]));
  assert.deepEqual(
    (await snapshot()).operations.map((o) => o.id),
    ['old-income'],
  );
  assert.deepEqual(before.operations, []);
});
