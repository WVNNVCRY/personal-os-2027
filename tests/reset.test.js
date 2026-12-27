import 'fake-indexeddb/auto';
import {
  inspectFinance as snapshot,
  initialize,
} from './fixtures/pre-start.js';
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import Dexie from 'dexie';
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
  goals: [],
  tasks: [],
  theme: 'light',
  active: 'settings',
  resetId: 'new-reset',
};
beforeEach(async () => {
  await db.open();
  await initialize({ transactions: [{ title: 'old fixture', amount: 25 }] });
});
afterEach(async () => {
  await db.delete();
});

test('reset clears finance and replaces only this app LocalStorage key', async () => {
  const storage = new Storage();
  storage.setItem(APP_STORAGE_KEY, '{"notes":"test"}');
  storage.setItem('another-app', 'keep');
  assert.deepEqual(await resetLocalData(replacement, storage), empty());
  assert.deepEqual(await snapshot(), empty());
  assert.deepEqual(JSON.parse(storage.getItem(APP_STORAGE_KEY)), replacement);
  assert.equal(storage.getItem('another-app'), 'keep');
});
test('LocalStorage failure aborts financial reset without partial deletion', async () => {
  const storage = new Storage();
  const old = '{"notes":"keep"}';
  storage.setItem(APP_STORAGE_KEY, old);
  const oldFinance = await snapshot();
  storage.onWrite = () => {
    throw Error('fixture write failure');
  };
  await assert.rejects(
    resetLocalData(replacement, storage),
    /fixture write failure/,
  );
  assert.equal(storage.getItem(APP_STORAGE_KEY), old);
  assert.deepEqual(await snapshot(), oldFinance);
});
for (const previous of [null, '{"notes":"keep"}']) {
  test(`IndexedDB abort restores previous LocalStorage (${previous === null ? 'absent' : 'present'})`, async () => {
    const storage = new Storage();
    if (previous !== null) storage.setItem(APP_STORAGE_KEY, previous);
    const oldFinance = await snapshot();
    storage.onWrite = () => {
      storage.onWrite = null;
      Dexie.currentTransaction.abort();
    };
    await assert.rejects(resetLocalData(replacement, storage));
    assert.equal(storage.getItem(APP_STORAGE_KEY), previous);
    assert.deepEqual(await snapshot(), oldFinance);
  });
}
test('reset identifiers tolerate missing or malformed old data', () => {
  assert.equal(readResetId(null), '');
  assert.equal(readResetId('bad json'), '');
  assert.equal(readResetId('{}'), '');
  assert.equal(readResetId('{"resetId":"abc"}'), 'abc');
});
