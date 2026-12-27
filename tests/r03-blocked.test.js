import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import Dexie from 'dexie';
import { db } from '../src/storage/database.js';
import { startup } from '../src/storage/startup.js';
import { financeV2 } from './fixtures/r02.js';

test(
  'A-07 blocked upgrade stays closed after the blocking tab goes away',
  { timeout: 5000 },
  async () => {
    const old = new Dexie(db.name);
    old.version(2).stores({ state: 'id' });
    await old.open();
    const row = { id: 'main', data: financeV2() };
    await old.state.add(row);
    old.close();
    // A native client that ignores versionchange until blocked is reported.
    const client = await new Promise((resolve, reject) => {
      const request = indexedDB.open(db.name);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    let blocked = false;
    db.on('blocked', () => {
      blocked = true;
      client.close();
    });
    try {
      await assert.rejects(
        startup({
          initial: {},
          locks: { request: (name, options, run) => run() },
          storage: {
            getItem() {
              assert.fail();
            },
            setItem() {
              assert.fail();
            },
          },
        }),
      );
      assert.equal(blocked, true);
      await old.open();
      assert.equal(old.verno, 2);
      assert.deepEqual(await old.state.get('main'), row);
    } finally {
      client.close();
      old.close();
      await db.delete();
    }
  },
);
