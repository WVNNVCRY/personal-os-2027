import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import Dexie from 'dexie';
import { db } from '../src/storage/database.js';
import { startup } from '../src/storage/startup.js';
import { financeV2, legacyApp } from './fixtures/r02.js';
import { mutate } from '../src/finance/store.js';

test('Checkpoint 02: invalid intermediate balance rolls back legacy upgrade before local writes', async () => {
  const old = new Dexie(db.name);
  old.version(1).stores({ state: 'id' });
  const finance = financeV2();
  finance.accounts[0].allowNegative = false;
  finance.operations.push({
    ...finance.operations[0],
    type: 'expense',
    id: 'early',
    order: 0,
  });
  const row = { id: 'main', data: finance };
  await old.state.add(row);
  old.close();
  const original = JSON.stringify(legacyApp());
  let raw = original;
  const start = () =>
    startup({
      initial: legacyApp(),
      locks: { request: (_, options, run) => run() },
      storage: {
        getItem: () => raw,
        setItem: (_, value) => {
          raw = value;
        },
      },
    });
  await assert.rejects(start(), /Недостаточно средств/);
  assert.equal(raw, original);
  await assert.rejects(mutate((s) => s));
  db.close();
  await old.open();
  try {
    assert.deepEqual(await old.state.get('main'), row);
  } finally {
    await old.delete();
  }
});
