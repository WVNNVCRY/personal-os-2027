import { boot, locks, abortCommit } from './fixtures/r05.js';
import { maintain, readBundle } from '../src/storage/protocol.js';
import { startup } from '../src/storage/startup.js';
import Dexie from 'dexie';
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { db } from '../src/storage/database.js';
import {
  seedLegacy,
  database,
  appKey,
  legacyApp,
  financeV2,
} from './fixtures/r02.js';
import {
  replaceLocked,
  resetLocalData,
  restoreLocalData,
} from '../src/storage/reset.js';
import { snapshot } from '../src/finance/store.js';
import { refreshRates } from '../src/finance/rates-service.js';
import { migrateRuns } from '../src/sport/data.js';
import { recoverLocked } from '../src/storage/recovery.js';

afterEach(async () => db.delete());

function memory(raw = null) {
  return {
    getItem: () => raw,
    setItem: (_, value) => {
      raw = value;
    },
    removeItem: () => {
      raw = null;
    },
  };
}
const control = () => db.meta.get('control');
const read = async (storage) => ({
  key: storage.getItem(appKey),
  meta: await control(),
  finance: await db.state.get('main'),
  sport: await db.sport.get('main'),
  drafts: await db.drafts.toArray(),
});
async function reopen(storage) {
  db.close();
  await boot(storage);
  const once = await read(storage);
  db.close();
  await boot(storage);
  assert.deepEqual(await read(storage), once);
  return once;
}

const habit = {
  id: 'h',
  version: 2,
  type: 'repeat',
  name: 'Test',
  note: '',
  target: 2,
  targetHistory: [{ from: '2026-03-09', target: 4 }],
  logs: { '2026-03-08': 2 },
};
const runs = [{ id: 'one', kind: 'Бег', km: 5, minutes: 25 }];
async function seed() {
  const storage = memory();
  const app = await boot(storage);
  await restoreLocalData(
    { ...app, habitTrackers: [habit] },
    financeV2(),
    migrateRuns(runs),
    storage,
    { locks },
  );
  const current = JSON.parse(storage.getItem(appKey));
  await db.drafts.add({ id: 'draft', resetId: current.resetId });
  storage.setItem(appKey, '  ' + storage.getItem(appKey) + '\n');
  return storage;
}

// Deny access immediately after a physical boundary. Even the exception
// handler cannot compensate until a new connection opens the data.
async function interrupt(storage, kind, stage) {
  if (kind === 'migration') await db.open();
  const before = await read(storage);
  let offline = false;
  const proxy = {
    getItem(key) {
      if (offline) throw Error('offline');
      return storage.getItem(key);
    },
    setItem(key, value) {
      if (stage !== 'pending') storage.setItem(key, value);
      if (stage === 'undo') {
        if (value === before.key) offline = true;
        else abortCommit();
      } else if (stage !== 'commit') offline = true;
    },
  };
  const app = { ...legacyApp(), notes: 'next' };
  const command =
    kind === 'migration'
      ? boot(proxy)
      : kind === 'reset'
        ? resetLocalData(app, proxy, { locks })
        : restoreLocalData(app, financeV2(), migrateRuns([]), proxy, { locks });
  if (stage === 'commit') await command;
  else {
    await assert.rejects(
      command,
      (e) => /восстановление/.test(e.message) && e.cause?.message === 'offline',
    );
    assert.ok((await control()).pending);
    await assert.rejects(snapshot());
  }
  return before;
}

for (const kind of ['reset', 'replace']) {
  for (const stage of ['pending', 'setItem', 'undo', 'commit']) {
    test('A-08 ' + kind + ' / ' + stage + ' / two opens', async () => {
      const storage = await seed();
      const before = await interrupt(storage, kind, stage);
      const result = await reopen(storage);
      if (stage !== 'commit') {
        assert.deepEqual(result, before);
        return;
      }
      const app = JSON.parse(result.key);
      assert.notEqual(app.resetId, before.meta.resetId);
      assert.equal(app.resetId, result.meta.resetId);
      assert.equal(result.meta.pending, null);
      assert.ok(result.meta.lastOperationId);
      for (const row of [app, result.finance, result.sport]) {
        assert.equal(row.lastOperationId, result.meta.lastOperationId);
        assert.equal(row.revision, 0);
      }
      assert.deepEqual(result.drafts, []);
      assert.equal(
        result.finance.data.operations.length,
        kind === 'reset' ? 0 : 1,
      );
      assert.deepEqual(result.sport.data, migrateRuns([]));
      assert.equal(app.notes, 'next');
    });
  }
}

test('A-08 denied undo twice, aborted marker removal and restart', async () => {
  const storage = await seed();
  const before = await interrupt(storage, 'reset', 'setItem');
  const interrupted = await read(storage);
  for (let i = 0; i < 2; i++) {
    db.close();
    await assert.rejects(
      boot({
        ...storage,
        setItem() {
          throw Error('quota');
        },
      }),
      /quota/,
    );
    await assert.rejects(snapshot());
    assert.deepEqual(await read(storage), interrupted);
  }
  function abortUndo() {
    db.meta.hook('updating').unsubscribe(abortUndo);
    Dexie.currentTransaction.abort();
  }
  db.meta.hook('updating', abortUndo);
  await assert.rejects(boot(storage));
  assert.equal(storage.getItem(appKey), before.key);
  assert.deepEqual(await control(), interrupted.meta);
  assert.deepEqual(await reopen(storage), before);
});

test('A-08 foreign key, changed control or corrupt journal preserve evidence', async () => {
  const storage = await seed();
  await interrupt(storage, 'replace', 'setItem');
  const original = await read(storage);
  for (const raw of [
    '{',
    null,
    JSON.stringify({ ...JSON.parse(original.key), resetId: 'foreign' }),
    JSON.stringify({ ...JSON.parse(original.key), notes: 'changed' }),
  ]) {
    storage.setItem(appKey, raw);
    await assert.rejects(boot(storage));
    assert.deepEqual(await read(storage), { ...original, key: raw });
  }
  storage.setItem(appKey, original.key);
  for (const patch of [
    { resetId: 'other' },
    { pending: { ...original.meta.pending, previous: null } },
  ]) {
    await db.meta.put({ ...original.meta, ...patch });
    const evidence = await read(storage);
    await assert.rejects(boot(storage));
    assert.deepEqual(await read(storage), evidence);
  }
});

test('A-08 stale base and failed journal have no effect', async () => {
  const storage = await seed();
  const before = await read(storage);
  const base = {
    resetId: before.meta.resetId,
    revisions: { finance: 1, sport: 0, app: 0 },
  };
  await assert.rejects(
    resetLocalData(legacyApp(), storage, { locks, base }),
    /изменились/,
  );
  await assert.rejects(
    resetLocalData(legacyApp(), storage, { locks: null }),
    /Web Locks/,
  );
  function deny() {
    db.meta.hook('updating').unsubscribe(deny);
    throw Error('quota');
  }
  db.meta.hook('updating', deny);
  await assert.rejects(
    resetLocalData(legacyApp(), storage, { locks }),
    /quota/,
  );
  assert.deepEqual(await read(storage), before);
});

test('A-08 interrupted migration restores absence or exact legacy bytes before retry', async () => {
  for (const old of [
    null,
    JSON.stringify({ ...legacyApp(), runs, habitTrackers: [habit] }),
  ]) {
    const storage = memory(old);
    let denied = false;
    await assert.rejects(
      boot({
        ...storage,
        getItem(key) {
          if (denied) throw Error('offline');
          return storage.getItem(key);
        },
        setItem(k, v) {
          storage.setItem(k, v);
          denied = true;
        },
      }),
    );
    assert.ok((await control()).pending);
    await locks.request('personal-os-2027:data', { mode: 'exclusive' }, () =>
      recoverLocked(storage),
    );
    assert.equal(storage.getItem(appKey), old);
    assert.equal(await db.state.count(), 0);
    const result = await reopen(storage);
    assert.deepEqual(result.sport.data, migrateRuns(old ? runs : []));
    await db.delete();
  }
});

test('A-08 unreadable confirmation keeps the committed generation and operation ID', async () => {
  const storage = await seed();
  const before = await read(storage);
  let written = false;
  const inaccessible = {
    ...storage,
    setItem(k, v) {
      storage.setItem(k, v);
      written = true;
    },
    getItem(key) {
      if (written && Dexie.currentTransaction?.mode === 'readonly')
        throw Error('offline');
      return storage.getItem(key);
    },
  };
  const operationId = crypto.randomUUID();
  const base = {
    resetId: before.meta.resetId,
    revisions: { app: 0, finance: 0, sport: 0 },
  };
  let published = false;
  await assert.rejects(
    resetLocalData(legacyApp(), inaccessible, {
      locks,
      operationId,
      base,
      invalidate() {
        published = true;
      },
    }),
    (e) => e.status === 'unknown' && e.operationId === operationId,
  );
  assert.equal(published, false);
  await assert.rejects(snapshot());
  const after = await reopen(storage);
  assert.equal(after.meta.lastOperationId, operationId);
  assert.notEqual(after.meta.resetId, before.meta.resetId);
  await assert.rejects(
    resetLocalData(legacyApp(), storage, { locks, base, operationId }),
  );
  assert.deepEqual(await read(storage), after);
});

test('A-08 startup rejects missing or mismatched committed IDs and preserves all stores', async () => {
  const storage = await seed();
  const before = await read(storage);
  for (const id of [undefined, null, 'different']) {
    const damaged = { ...before.meta, lastOperationId: id };
    if (id === undefined) delete damaged.lastOperationId;
    await db.meta.put(damaged);
    const evidence = await read(storage);
    await assert.rejects(boot(storage));
    await assert.rejects(snapshot());
    assert.deepEqual(await read(storage), evidence);
  }
});

test('A-08 command entry compensates but never continues the destructive request', async () => {
  const storage = await seed();
  const before = await interrupt(storage, 'replace', 'setItem');
  await assert.rejects(
    resetLocalData(legacyApp(), storage, { locks }),
    /восстановление/,
  );
  assert.deepEqual(await read(storage), before);
});

test('A-08 a missing ready key cannot be recreated through reset', async () => {
  const storage = await seed();
  storage.removeItem(appKey);
  const evidence = await read(storage);
  await assert.rejects(resetLocalData(legacyApp(), storage, { locks }));
  assert.deepEqual(await read(storage), evidence);
});

test('A-04 / A-08 locked adapter requires a complete base, publishes only after release', async () => {
  const storage = await seed();
  const before = await read(storage);
  const base = {
    resetId: before.meta.resetId,
    revisions: { app: 0, finance: 0, sport: 0 },
  };
  const { replaceLocked } = await import('../src/storage/reset.js');
  const command = {
    kind: 'reset',
    app: legacyApp(),
    operationId: crypto.randomUUID(),
    storage,
  };
  await locks.request(
    'personal-os-2027:data',
    { mode: 'exclusive' },
    async () => {
      for (const partial of [
        undefined,
        { ...base, revisions: { finance: 0 } },
      ]) {
        await assert.rejects(
          replaceLocked({ ...command, base: partial }),
          (e) => e.status === 'conflict' && e.version.resetId === base.resetId,
        );
        assert.deepEqual(await read(storage), before);
      }
      const result = await replaceLocked({ ...command, base });
      assert.equal(result.operationId, command.operationId);
      assert.notEqual(result.version.resetId, base.resetId);
      assert.deepEqual(result.version.revisions, base.revisions);
    },
  );
  let held = false;
  let count = 0;
  const coordinator = {
    async request(name, options, run) {
      assert.equal(held, false);
      held = true;
      try {
        return await locks.request(name, options, run);
      } finally {
        held = false;
      }
    },
  };
  await resetLocalData(legacyApp(), storage, {
    locks: coordinator,
    invalidate(current) {
      assert.equal(held, false);
      assert.equal(
        current.resetId,
        JSON.parse(storage.getItem(appKey)).resetId,
      );
      count++;
    },
  });
  assert.equal(count, 1);
});

test('A-08 unexpected sport revision blocks undo and preserves both keys', async () => {
  const storage = await seed();
  await interrupt(storage, 'reset', 'setItem');
  await db.sport.update('main', { revision: 2, lastOperationId: 'foreign' });
  const evidence = await read(storage);
  await assert.rejects(boot(storage));
  assert.deepEqual(await read(storage), evidence);
  await assert.rejects(snapshot());
});

for (const stage of ['pending', 'setItem', 'undo', 'commit']) {
  test(
    'A-08 v1 migration / ' +
      stage +
      ' / preserves historical finance and target changes',
    async () => {
      const storage = memory();
      const app = { ...legacyApp(), runs, habitTrackers: [habit] };
      await seedLegacy(
        { key: appKey, name: database, app, finance: financeV2() },
        storage,
      );
      const before = await interrupt(storage, 'migration', stage);
      if (stage !== 'commit') {
        await locks.request(
          'personal-os-2027:data',
          { mode: 'exclusive' },
          () => recoverLocked(storage),
        );
        assert.deepEqual(await read(storage), before);
      }
      const committed = await reopen(storage);
      assert.deepEqual(committed.finance.data, before.finance.data);
      assert.equal(committed.finance.data.operations[0].rub, null);
      assert.equal(committed.finance.data.operations[0].usd, 10000);
      assert.deepEqual(committed.sport.data, migrateRuns(runs));
      assert.deepEqual(
        JSON.parse(committed.key).habitTrackers,
        app.habitTrackers,
      );
      assert.equal(committed.meta.pending, null);
    },
  );
}

// Exercise the real network completion path separately from the quiescent
// recovery matrix. The old request already owns an fx revision before reset.
for (const outcome of ['quote', 'error']) {
  test(
    'A-08 late FX ' +
      outcome +
      ' after a committed Reset preserves the complete generation',
    async () => {
      const storage = await seed();
      const started = Promise.withResolvers();
      const response = Promise.withResolvers();
      const now = Date.UTC(2026, 11, 27);
      const pending = refreshRates({
        online: true,
        now: () => now,
        fetcher: async () => {
          started.resolve();
          return response.promise;
        },
      });
      await Promise.race([
        started.promise,
        pending.then(() => assert.fail('Expected a pending quote')),
      ]);
      const old = await read(storage);
      assert.ok(old.finance.data.fx.revision);
      await resetLocalData(legacyApp(), storage, { locks });
      const cleared = await read(storage);
      assert.notEqual(cleared.meta.resetId, old.meta.resetId);
      assert.equal(cleared.finance.data.fx, undefined);
      if (outcome === 'quote') {
        response.resolve({
          ok: true,
          json: async () => ({
            result: 'success',
            base_code: 'USD',
            rates: { USD: 1, RUB: 100, EUR: 0.8 },
            time_last_update_unix: now / 1000 - 1,
            time_next_update_unix: now / 1000 + 3600,
          }),
        });
      } else response.reject(Error('offline'));
      const result = await pending;
      assert.equal(result.updated, false);
      assert.deepEqual(result.state, cleared.finance.data);
      assert.deepEqual(await read(storage), cleared);
      assert.deepEqual(await reopen(storage), cleared);
    },
  );
}

test('Checkpoint 03: Reset between snapshot and claim leaves all rows and operation IDs intact', async () => {
  const storage = await seed();
  const source = await snapshot();
  await resetLocalData(legacyApp(), storage, { locks });
  const cleared = await read(storage);
  let calls = 0;
  const result = await refreshRates({
    source,
    force: true,
    online: true,
    fetcher: async () => {
      calls++;
      throw Error('offline');
    },
  });
  assert.equal(result.updated, false);
  assert.equal(calls, 0);
  assert.deepEqual(await read(storage), cleared);
  assert.deepEqual(await reopen(storage), cleared);
});

for (const kind of ['reset', 'replace']) {
  test(
    'Checkpoint 03: maintain owns a single lock through ' +
      kind +
      ' and recovery in another open client',
    async () => {
      const storage = await seed();
      const before = await read(storage);
      // Capture an actual crash image, then return to the still-running reader.
      await interrupt(storage, kind, 'setItem');
      const interrupted = await read(storage);
      await reopen(storage);

      let held = false;
      const modes = [];
      const manager = {
        async request(name, { mode }, run) {
          assert.equal(name, 'personal-os-2027:data');
          assert.equal(held, false);
          assert.equal(Dexie.currentTransaction, null);
          held = true;
          modes.push(mode);
          try {
            return await run();
          } finally {
            held = false;
          }
        },
      };
      await startup({ initial: legacyApp(), storage, locks: manager });
      const bundle = await readBundle();
      const base = {
        resetId: bundle.app.resetId,
        revisions: {
          app: bundle.app.revision,
          finance: before.finance.revision,
          sport: before.sport.revision,
        },
      };
      await db.meta.put(interrupted.meta);
      storage.setItem(appKey, interrupted.key);
      modes.length = 0;
      await assert.rejects(snapshot(), /повторная проверка/);
      assert.deepEqual(modes, ['shared', 'exclusive']);
      assert.deepEqual(await read(storage), before);
      assert.deepEqual(await readBundle(), bundle);
      modes.length = 0;
      const operationId = crypto.randomUUID();
      const result = await maintain(base, (current) =>
        replaceLocked({ ...bundle, kind, operationId, base: current, storage }),
      );
      assert.deepEqual(modes, ['exclusive']);
      assert.equal(held, false);
      const after = await read(storage);
      assert.equal(after.meta.lastOperationId, operationId);
      assert.equal(result.app.resetId, after.meta.resetId);
      assert.notEqual(after.meta.resetId, base.resetId);
      assert.deepEqual(await reopen(storage), after);
    },
  );
}
