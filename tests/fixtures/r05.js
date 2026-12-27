import 'fake-indexeddb/auto';
import { startup } from '../../src/storage/startup.js';
import { legacyApp } from './r02.js';
import { db } from '../../src/storage/database.js';
import Dexie from 'dexie';
import assert from 'node:assert/strict';

export const locks = {
  request(name, options, run) {
    assert.equal(name, 'personal-os-2027:data');
    assert.equal(options.mode, 'exclusive');
    assert.equal(Dexie.currentTransaction, null);
    return run();
  },
};
export const boot = (storage) =>
  startup({
    initial: legacyApp(),
    storage,
    locks: {
      request(name, options, run) {
        if (options.mode === 'shared') {
          assert.equal(name, 'personal-os-2027:data');
          assert.equal(Dexie.currentTransaction, null);
          return run();
        }
        return locks.request(name, options, run);
      },
    },
  });

export function abortCommit(event = 'updating') {
  function abort() {
    db.state.hook(event).unsubscribe(abort);
    Dexie.currentTransaction.abort();
  }
  db.state.hook(event, abort);
}
