import { boot, locks, abortCommit } from './fixtures/r05.js';
import 'fake-indexeddb/auto';
import { inspectFinance as snapshot } from './fixtures/pre-start.js';
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { db } from '../src/finance/store.js';
import { empty } from '../src/finance/core.js';
import {
  APP_STORAGE_KEY,
  readResetId,
  resetLocalData,
} from '../src/storage/reset.js';

class Storage {
  values = new Map();
  onWrite = null;
  getItem(key) {
    return this.values.get(key) ?? null;
  }
  setItem(key, value) {
    this.onWrite?.(key, value);
    this.values.set(key, value);
  }
  removeItem(key) {
    this.values.delete(key);
  }
}
const replacement = {
  habitTrackers: [],
  goals: [],
  tasks: [],
  theme: 'light',
  active: 'settings',
  resetId: 'new-reset',
};
let storage;
beforeEach(async () => {
  storage = new Storage();
  await db.open();
  storage.setItem(
    APP_STORAGE_KEY,
    JSON.stringify({
      goals: [],
      transactions: [{ title: 'old fixture', amount: 25 }],
    }),
  );
  await boot(storage);
});
afterEach(async () => {
  await db.delete();
});

test('reset clears finance and replaces only this app LocalStorage key', async () => {
  storage.setItem('another-app', 'keep');
  assert.deepEqual(
    await resetLocalData(replacement, storage, { locks }),
    empty(),
  );
  assert.deepEqual(await snapshot(), empty());
  assert.deepEqual(JSON.parse(storage.getItem(APP_STORAGE_KEY)), replacement);
  assert.equal(storage.getItem('another-app'), 'keep');
});
test('LocalStorage failure aborts financial reset without partial deletion', async () => {
  const old = storage.getItem(APP_STORAGE_KEY);
  const oldFinance = await snapshot();
  storage.onWrite = () => {
    throw Error('fixture write failure');
  };
  await assert.rejects(
    resetLocalData(replacement, storage, { locks }),
    /fixture write failure/,
  );
  assert.equal(storage.getItem(APP_STORAGE_KEY), old);
  assert.deepEqual(await snapshot(), oldFinance);
});
for (const previous of [null, '{"notes":"keep"}']) {
  test(`IndexedDB abort restores previous LocalStorage (${previous === null ? 'absent' : 'present'})`, async () => {
    if (previous === null) {
      await db.delete();
      storage.removeItem(APP_STORAGE_KEY);
      abortCommit('creating');
      await assert.rejects(boot(storage));
      assert.equal(storage.getItem(APP_STORAGE_KEY), null);
      assert.equal(await db.state.count(), 0);
      assert.equal((await db.meta.get('control')).pending, undefined);
      return;
    }
    const original = storage.getItem(APP_STORAGE_KEY);
    const oldFinance = await snapshot();
    abortCommit();
    await assert.rejects(resetLocalData(replacement, storage, { locks }));
    assert.equal(storage.getItem(APP_STORAGE_KEY), original);
    assert.deepEqual(await snapshot(), oldFinance);
  });
}
test('reset identifiers tolerate missing or malformed old data', () => {
  assert.equal(readResetId(null), '');
  assert.equal(readResetId('bad json'), '');
  assert.equal(readResetId('{}'), '');
  assert.equal(readResetId('{"resetId":"abc"}'), 'abc');
});
