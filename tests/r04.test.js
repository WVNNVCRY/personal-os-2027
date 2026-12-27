import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { startup } from '../src/storage/startup.js';
import { db, gateStartup } from '../src/storage/database.js';
import {
  execute,
  read,
  readBundle,
  subscribe,
  repository,
  maintain,
} from '../src/storage/protocol.js';
import { createHabits } from '../src/habits/api.js';
import { increment } from '../src/habits/core.js';
import { snapshot, mutate, writeRate } from '../src/finance/store.js';
import { sportSnapshot, mutateSport } from '../src/sport/store.js';
import { legacyApp, appKey } from './fixtures/r02.js';

const initial = {
  ...legacyApp(),
  theme: 'dark',
  habitTrackers: [
    {
      version: 1,
      id: 'h',
      name: 'Synthetic',
      note: '',
      type: 'repeat',
      target: 2,
      logs: {},
    },
  ],
};
let raw, fail, active, trace;
const storage = {
  getItem(key) {
    assert.equal(key, appKey);
    return raw;
  },
  setItem(key, value) {
    assert.equal(key, appKey);
    if (fail) throw fail;
    raw = value;
  },
};
let queue = Promise.resolve();
const locks = {
  request(name, { mode }, run) {
    assert.equal(name, 'personal-os-2027:data');
    const section = async () => {
      assert.equal(active, null);
      trace.push(mode);
      active = mode;
      try {
        return await run();
      } finally {
        active = null;
      }
    };
    if (mode === 'exclusive') {
      const result = queue.then(section);
      queue = result.catch(() => {});
      return result;
    }
    trace.push(mode);
    assert.notEqual(active, 'exclusive');
    return run();
  },
};
async function start(extra = {}) {
  raw = null;
  active = null;
  trace = [];
  fail = null;
  return startup({ initial, locks, storage, ...extra });
}
afterEach(async () => {
  gateStartup(false);
  await db.delete();
});
const habits = createHabits(repository, {
  queries: { all: (x) => x },
  commands: { mark: (items) => increment(items, 'h', 1) },
});
const mark = (base, operationId = crypto.randomUUID()) =>
  habits.execute({ base, operationId, type: 'mark', payload: {} });
const theme = (base, operationId) =>
  execute('app', { base, operationId }, (data) => ({
    data: { ...data, theme: 'light' },
  }));
test('A-03 real Habits repository: competing marks, explicit retry, stale theme, replay', async () => {
  await start();
  const { version: base } = await habits.read({ type: 'all' });
  const responses = await Promise.all([mark(base, 'a'), mark(base, 'b')]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [
    'committed',
    'conflict',
  ]);
  const id = responses.find((r) => r.status === 'committed').operationId;
  assert.equal((await mark(base, id)).status, 'committed');
  assert.equal(JSON.parse(raw).revision, 1);
  assert.equal((await mark(responses[0].version)).status, 'committed');
  assert.equal((await theme(base, 'theme')).status, 'conflict');
  const next = await theme((await read('app')).version, 'new-theme');
  assert.equal(next.status, 'committed');
  assert.deepEqual(Object.values(next.data.habitTrackers[0].logs), [2]);
  assert.equal(next.data.revision, 3);
  assert.deepEqual(next.data.tasks, []);
  assert.ok(trace.every((x) => x === 'exclusive' || x === 'shared'));
});
test('A-03 Dexie serializes competing Finance and Sport commands and rejects generation ABA', async () => {
  await start();
  for (const [area, table, load, save] of [
    ['finance', db.state, snapshot, mutate],
    ['sport', db.sport, sportSnapshot, mutateSport],
  ]) {
    const form = await load();
    const calls = await Promise.allSettled([
      save((x) => x, form),
      save((x) => x, form),
    ]);
    assert.equal(calls.filter((x) => x.status === 'fulfilled').length, 1);
    assert.equal(
      calls.find((x) => x.status === 'rejected').reason.status,
      'conflict',
    );
    const row = await table.get('main');
    assert.equal(row.revision, 1);
    const existing = await load();
    await db.meta.update('control', { resetId: 'other' });
    raw = JSON.stringify({ ...JSON.parse(raw), resetId: 'other' });
    await assert.rejects(
      save((x) => x, existing),
      { status: 'conflict' },
    );
    assert.deepEqual(await table.get('main'), row);
    await db.meta.update('control', { resetId: initial.resetId });
    raw = JSON.stringify({ ...JSON.parse(raw), resetId: initial.resetId });
    assert.equal((await read(area)).version.revisions[area], 1);
  }
});
test('A-04 pending releases shared before recovery, denies writes and bundles without locks', async () => {
  let seen;
  await start({
    recover: async (marker) => {
      assert.equal(active, 'exclusive');
      seen = marker;
    },
  });
  await db.meta.update('control', { pending: { operationId: 'restore' } });
  await assert.rejects(snapshot());
  assert.deepEqual(trace, ['exclusive', 'shared', 'exclusive']);
  assert.deepEqual(seen, { operationId: 'restore' });
  await db.meta.update('control', { pending: null });
  db.close();
  const stable = await startup({ initial, locks: null, storage });
  assert.deepEqual(stable, JSON.parse(raw));
  const before = await snapshot();
  await assert.rejects(
    mutate((x) => x, before),
    /Web Locks/,
  );
  await assert.rejects(readBundle());
  const app = await read('app');
  assert.equal((await mark(app.version)).status, 'failed');
  assert.equal((await db.state.get('main')).revision, 0);
  assert.equal(JSON.parse(raw).revision, 0);
});
test('A-05 quota, invalid input and abort retain originals; same ID retry and observer failure', async () => {
  await start();
  const original = raw;
  const base = (await read('app')).version;
  fail = new DOMException('quota', 'QuotaExceededError');
  const quota = await mark(base, 'one');
  assert.equal(quota.status, 'failed');
  assert.equal(quota.code, 'QuotaExceededError');
  assert.equal(raw, original);
  fail = null;
  const invalid = await execute('app', { base, operationId: 'bad' }, () => ({
    code: 'invalid_data',
  }));
  assert.equal(invalid.status, 'invalid');
  assert.equal(raw, original);
  assert.equal((await mark(base, 'one')).status, 'committed');
  const finance = await read('finance');
  const command = { operationId: 'once', base: finance.version };
  const abort = () => {
    throw Error('abort');
  };
  db.state.hook('updating', abort);
  const failed = await execute('finance', command, (data) => ({ data }));
  db.state.hook('updating').unsubscribe(abort);
  assert.equal(failed.status, 'failed');
  assert.equal((await db.state.get('main')).revision, 0);
  let count = 0;
  const stop = subscribe('finance', null, () => {
    throw Error('observer');
  });
  const write = () =>
    execute('finance', command, (data) => {
      count++;
      return { data };
    });
  assert.equal((await write()).status, 'committed');
  assert.equal((await write()).replayed, true);
  assert.equal(count, 1);
  stop();
  assert.equal((await db.state.get('main')).revision, 1);
});
test('A-04 app and composite bases use exclusive, shared row commit checks all revisions', async () => {
  await start();
  const base = (await read('app')).version;
  await theme(base, 'theme');
  const outcome = await execute(
    'finance',
    {
      operationId: 'composite',
      base: { resetId: base.resetId, revisions: { app: 0, finance: 0 } },
    },
    (data) => ({ data }),
  );
  assert.equal(outcome.status, 'conflict');
  assert.equal(trace.at(-1), 'exclusive');
  const bundle = await readBundle();
  assert.equal(bundle.app.theme, 'light');
  assert.deepEqual(bundle.finance, await snapshot());
  assert.equal(trace.at(-1), 'shared');
});
test('A-03 rate adapter rejects a replaced generation even with matching request token', async () => {
  await start();
  const source = await snapshot();
  await db.meta.update('control', { resetId: 'replacement' });
  raw = JSON.stringify({ ...JSON.parse(raw), resetId: 'replacement' });
  const current = await writeRate(
    source,
    () => true,
    () => {
      throw Error('late response ran');
    },
  );
  assert.deepEqual(current, source);
  assert.equal((await db.state.get('main')).revision, 0);
});
test('A-05 subscribers reread persisted rows, stop cleanly, and recover after a missed signal', async () => {
  await start();
  const observed = [];
  let done;
  const received = new Promise((resolve) => {
    done = resolve;
  });
  const stop = subscribe('app', null, (ver, data) => {
    observed.push(ver.revisions.app);
    assert.equal(JSON.parse(raw).revision, data.revision);
    if (data.revision === 1) done();
  });
  const result = await mark((await read('app')).version);
  assert.equal(result.status, 'committed');
  await received;
  stop();
  await mark(result.version);
  assert.equal(observed.at(-1), 1);
});

test('A-05 a lost Dexie response is checked after lock release, an unreadable outcome stays unknown', async () => {
  await start();
  const row = await read('finance');
  const command = { operationId: 'lost', base: row.version };
  let calls = 0;
  const drop = {
    request: async (name, options, run) => {
      const value = await locks.request(name, options, run);
      if (value.status === 'committed' && !value.replayed)
        throw Error('lost response');
      return value;
    },
  };
  gateStartup(false, { locks: drop, storage });
  const update = () =>
    execute('finance', command, (data) => {
      calls++;
      return { data };
    });
  assert.equal((await update()).status, 'committed');
  assert.equal((await update()).status, 'committed');
  assert.equal(calls, 1);
  assert.equal((await db.state.get('main')).revision, 1);
  gateStartup(false, {
    locks: {
      request: async (name, options, run) => {
        const outcome = await run();
        if (outcome.status === 'committed')
          await db.meta.update('control', {
            pending: { operationId: 'pending' },
          });
        throw Error('lost');
      },
    },
    storage,
  });
  const next = await execute(
    'finance',
    {
      operationId: 'ambiguous',
      base: { resetId: row.version.resetId, revisions: { finance: 1 } },
    },
    (data) => ({ data }),
  );
  assert.equal(next.status, 'unknown');
  assert.equal((await db.state.get('main')).revision, 2);
});

test('A-04 no-lock startup rejects changes, pending and damaged generations without writing', async () => {
  await start();
  db.close();
  const saved = raw;
  let calls = 0;
  const unstable = { ...storage, getItem: () => (++calls === 3 ? null : raw) };
  await assert.rejects(startup({ initial, locks: null, storage: unstable }));
  assert.equal(raw, saved);
  await db.meta.update('control', { pending: { operationId: 'unresolved' } });
  await assert.rejects(startup({ initial, locks: null, storage }));
  assert.equal(raw, saved);
  await db.meta.update('control', { pending: null, resetId: 'new' });
  await assert.rejects(startup({ initial, locks: null, storage }));
  assert.equal(raw, saved);
});

test('A-03 focus compensates for a lost storage event without a local write', async () => {
  await start();
  const events = new EventTarget();
  const original = {};
  for (const name of ['addEventListener', 'removeEventListener']) {
    original[name] = globalThis[name];
    globalThis[name] = events[name].bind(events);
  }
  let stop;
  try {
    const confirmed = Promise.withResolvers(),
      ready = Promise.withResolvers();
    stop = subscribe('app', null, (ver, data) => {
      if (ver.revisions.app === 0) ready.resolve();
      if (ver.revisions.app === 1) confirmed.resolve(data);
    });
    await ready.promise;
    raw = JSON.stringify({
      ...JSON.parse(raw),
      theme: 'light',
      revision: 1,
      lastOperationId: 'missed',
    });
    events.dispatchEvent(new Event('focus'));
    assert.equal((await confirmed.promise).theme, 'light');
    assert.equal(JSON.parse(raw).revision, 1);
  } finally {
    stop?.();
    for (const [name, fn] of Object.entries(original)) {
      if (fn) globalThis[name] = fn;
      else delete globalThis[name];
    }
  }
});

test('A-04 maintenance takes one exclusive, verifies all three versions and refuses a stale confirmation', async () => {
  await start();
  const initialBase = {
    resetId: (await db.meta.get('control')).resetId,
    revisions: { app: 0, finance: 0, sport: 0 },
  };
  let calls = 0;
  const action = async (current) => {
    assert.equal(active, 'exclusive');
    assert.deepEqual(current, initialBase);
    calls++;
  };
  await maintain(initialBase, action);
  assert.deepEqual(trace, ['exclusive', 'exclusive']);
  await mark((await read('app')).version);
  await assert.rejects(maintain(initialBase, action));
  await assert.rejects(
    maintain({ resetId: initialBase.resetId, revisions: { app: 1 } }, action),
  );
  assert.equal(calls, 1);
});

test('A-04 pending is reread after release and a resolved marker is not recovered twice', async () => {
  let recovered = 0;
  const race = {
    request: async (name, options, run) => {
      const outcome = await locks.request(name, options, run);
      if (options.mode === 'shared')
        await db.meta.update('control', { pending: null });
      return outcome;
    },
  };
  await start({
    locks: race,
    recover: () => {
      recovered++;
    },
  });
  await db.meta.update('control', {
    pending: { operationId: 'already-handled' },
  });
  await assert.rejects(snapshot());
  assert.deepEqual(trace, ['exclusive', 'shared', 'exclusive']);
  assert.equal(recovered, 0);
  assert.equal((await db.state.get('main')).revision, 0);
});

test('A-05 a failed post-commit render rereads one fact before reporting success', async () => {
  await start();
  let attempted = 0;
  const drawn = Promise.withResolvers();
  const stop = subscribe('app', null, (ver, data) => {
    if (ver.revisions.app !== 1) return;
    attempted++;
    if (attempted === 1) throw Error('render failed');
    drawn.resolve(data);
  });
  try {
    const result = await mark((await read('app')).version, 'single');
    assert.equal(result.status, 'committed');
    const current = await drawn.promise;
    assert.equal(current.lastOperationId, 'single');
    assert.deepEqual(Object.values(current.habitTrackers[0].logs), [1]);
    assert.equal(JSON.parse(raw).revision, 1);
  } finally {
    stop();
  }
});
test('A-05 denied lock, exhausted ID and stale commands do not call the domain handler', async () => {
  await start();
  const initialApp = await read('app');
  let changes = 0;
  const command = (operationId, base = initialApp.version) =>
    execute('app', { operationId, base }, (data) => {
      changes++;
      return { data };
    });
  assert.equal((await command(' ')).status, 'invalid');
  assert.equal(
    (
      await command('missing', {
        resetId: initialApp.version.resetId,
        revisions: { finance: 0 },
      })
    ).status,
    'invalid',
  );
  const first = await command('same');
  assert.equal(first.status, 'committed');
  assert.equal((await command('same', first.version)).status, 'conflict');
  await theme(first.version, 'newer');
  assert.equal((await command('same')).status, 'conflict');
  const saved = raw;
  gateStartup(false, {
    storage,
    locks: { request: () => Promise.reject(Error('denied')) },
  });
  assert.equal((await command('blocked')).status, 'failed');
  assert.equal(raw, saved);
  assert.equal(changes, 1);
});

test('A-05 malformed rows, bad metadata and invalid changes cannot stamp a revision', async () => {
  await start();
  const row = await read('finance');
  const command = { operationId: 'broken', base: row.version };
  const bad = await execute('finance', command, () => ({
    data: { version: -1 },
  }));
  assert.equal(bad.status, 'invalid');
  assert.equal((await db.state.get('main')).revision, 0);
  const app = await read('app');
  const invalid = await execute(
    'app',
    { base: app.version, operationId: 'reserved' },
    (data) => ({ data: { ...data, resetId: 'other' } }),
  );
  assert.equal(invalid.status, 'invalid');
  assert.equal(JSON.parse(raw).revision, 0);
  const denied = await execute(
    'app',
    { base: app.version, operationId: 'broken' },
    async (data) => ({ data }),
  );
  assert.equal(denied.status, 'invalid');
  await db.state.update('main', {
    revision: Number.MAX_SAFE_INTEGER,
    lastOperationId: 'old',
  });
  await assert.rejects(
    mutate((s) => s),
    /верси/,
  );
  assert.equal((await db.state.get('main')).lastOperationId, 'old');
});

test('A-04 pending on app, bundle and maintenance never requests a second exclusive', async () => {
  const recoveries = [];
  await start({
    recover: async (marker) => {
      assert.equal(active, 'exclusive');
      assert.equal(Dexie.currentTransaction, null);
      recoveries.push(marker.operationId);
    },
  });
  const base = (await read('app')).version;
  const full = {
    resetId: base.resetId,
    revisions: { app: 0, finance: 0, sport: 0 },
  };
  const before = raw;
  for (const run of [
    () => theme(base, 'blocked'),
    () => readBundle(),
    () => maintain(full, () => assert.fail('stale maintenance executed')),
  ]) {
    trace = [];
    const operationId = String(recoveries.length);
    await db.meta.update('control', { pending: { operationId } });
    await Promise.resolve()
      .then(run)
      .then(
        (result) => assert.equal(result.status, 'failed'),
        (error) =>
          assert.match(error.message, /проверка|проверить|восстановление/),
      );
    assert.deepEqual(trace, ['exclusive']);
    assert.equal(recoveries.at(-1), operationId);
    assert.equal(raw, before);
  }
  assert.deepEqual(recoveries, ['0', '1', '2']);
});
test('A-05 persistent denial of the common key preserves the last screen, blocks each write and isolates Dexie', async () => {
  await start();
  const initialApp = await read('app');
  const original = raw;
  const inaccessible = {
    getItem() {
      throw new DOMException('synthetic denied', 'SecurityError');
    },
    setItem() {
      assert.fail('blind setItem');
    },
  };
  gateStartup(false, { locks, storage: inaccessible });
  for (const screen of ['settings', 'finance', 'habits']) {
    const result = await execute(
      'app',
      { base: initialApp.version, operationId: screen },
      (data) => ({ data: { ...data, active: screen } }),
    );
    assert.equal(result.status, 'failed');
    assert.equal(result.storage, 'app');
    assert.equal(raw, original);
  }
  assert.ok(await snapshot());
  assert.ok(await sportSnapshot());
  gateStartup(false, { locks, storage });
  assert.equal((await theme(initialApp.version, 'retry')).status, 'committed');
});

test('A-03 a fresh token cannot rebase a stamped form across generations', async () => {
  await start();
  const previous = await read('app');
  const generation = 'synthetic-replacement';
  await db.meta.update('control', { resetId: generation });
  raw = JSON.stringify({ ...JSON.parse(raw), resetId: generation });
  let calls = 0;
  const result = await execute(
    'app',
    { base: previous.version, operationId: 'first' },
    (data) => {
      calls++;
      return { data };
    },
  );
  assert.equal(result.status, 'conflict');
  assert.equal(result.code, 'stale_generation');
  assert.equal(result.version.resetId, generation);
  assert.equal(calls, 0);
  assert.equal(JSON.parse(raw).revision, 0);
});

test('A-05 malformed, unreadable and missing app keys cannot replace the last usable snapshot', async () => {
  await start();
  const last = await read('app');
  const saved = raw;
  for (const invalid of ['{', null, '{}']) {
    raw = invalid;
    const response = await theme(last.version, crypto.randomUUID());
    assert.equal(response.status, 'failed');
    assert.equal(response.storage, 'app');
    assert.equal(raw, invalid);
    assert.equal(last.data.theme, 'dark');
    assert.equal((await snapshot()).version, 3);
  }
  raw = saved;
  assert.equal((await theme(last.version, 'explicit')).status, 'committed');
});

test('A-05 unreadable lock result followed by a newer write requires review and never replays automatically', async () => {
  await start();
  const row = await read('finance');
  let changes = 0;
  const lost = {
    request: async (name, options, run) => {
      const outcome = await locks.request(name, options, run);
      if (outcome.status === 'committed') {
        const latest = await db.state.get('main');
        await db.state.put({
          ...latest,
          revision: latest.revision + 1,
          lastOperationId: 'another-client',
        });
        throw Error('reply lost');
      }
      return outcome;
    },
  };
  gateStartup(false, { locks: lost, storage });
  const update = () =>
    execute(
      'finance',
      { operationId: 'unconfirmed', base: row.version },
      (data) => {
        changes++;
        return { data };
      },
    );
  const result = await update();
  assert.equal(result.status, 'conflict');
  assert.equal(result.code, 'unconfirmed');
  assert.equal(result.version.revisions.finance, 2);
  assert.equal((await update()).status, 'conflict');
  assert.equal(changes, 1);
});

test('A-05 late failure of the read-only transaction cannot undo a completed common-key setItem', async () => {
  await start();
  const opened = await read('app');
  let writes = 0;
  const quota = {
    ...storage,
    setItem(k, v) {
      storage.setItem(k, v);
      writes++;
      Dexie.currentTransaction.abort();
    },
  };
  gateStartup(false, { storage: quota, locks });
  const result = await theme(opened.version, 'app-boundary');
  assert.equal(result.status, 'committed');
  assert.equal(JSON.parse(raw).lastOperationId, 'app-boundary');
  assert.equal(
    (await theme(opened.version, 'app-boundary')).status,
    'committed',
  );
  assert.equal(writes, 1);
});

test('A-04 pending is handled ahead of damaged or absent prepared rows', async () => {
  let recoveries = 0;
  await start({
    recover: async (marker) => {
      assert.equal(marker.operationId, 'replacement');
      assert.equal(active, 'exclusive');
      assert.equal(Dexie.currentTransaction, null);
      recoveries++;
    },
  });
  await db.meta.update('control', { pending: { operationId: 'replacement' } });
  await db.state.clear();
  const before = raw;
  await assert.rejects(snapshot(), /провер/);
  assert.equal(recoveries, 1);
  assert.equal(raw, before);
  assert.equal(await db.state.count(), 0);
});

test('A-03 no data stamp on a lost update, invalid app change, empty key or mismatched scope', async () => {
  await start();
  const row = await read('app');
  const command = { operationId: 'x', base: row.version };
  const initialItem = raw;
  const missing = await execute('app', null, () => assert.fail('malformed'));
  assert.equal(missing.status, 'invalid');
  const bad = await execute('app', command, (data) => ({
    data: { ...data, habitTrackers: [{}] },
  }));
  assert.notEqual(bad.status, 'committed');
  assert.equal(raw, initialItem);
  const base = await read('finance');
  const result = await execute(
    'finance',
    { base: base.version, operationId: 'app-in-finance' },
    (data) => ({ data: { ...data, version: 888 } }),
  );
  assert.equal(result.status, 'invalid');
  assert.equal((await db.state.get('main')).revision, 0);
  await assert.rejects(read('unknown'));
  const denied = await execute(
    'app',
    {
      ...command,
      base: { ...row.version, revisions: { app: 0, unsupported: 1 } },
    },
    () => {
      throw Error('not called');
    },
  );
  assert.equal(denied.status, 'invalid');
  assert.equal(raw, initialItem);
});

test('R21 A-06 lost restart response, reopen, replay and conflicting deletion', async () => {
  await start();
  const api = createHabits(repository);
  const { version: base } = await read('app');
  const now = Date.parse('2026-12-22T12:00:05Z');
  const saved = await api.execute({
    base,
    type: 'save',
    operationId: 'create-q',
    payload: {
      now,
      fields: { type: 'quit', name: 'Timer', start: '2026-12-19T10:00' },
    },
  });
  assert.equal(saved.status, 'committed');
  const { habitTrackers, tasks } = JSON.parse(raw);
  const id = habitTrackers.at(-1).id;
  const request = {
    base: saved.version,
    type: 'restart',
    operationId: 'restart-q',
    payload: { id, now },
  };
  await api.execute(request);
  const reopened = createHabits(repository);
  const result = await reopened.execute(request);
  assert.equal(result.status, 'committed');
  assert.equal(
    (
      await reopened.execute({
        ...request,
        type: 'remove',
        operationId: 'delete-q',
      })
    ).status,
    'conflict',
  );
  const row = JSON.parse(raw);
  assert.equal(row.revision, 2);
  assert.equal(row.lastOperationId, 'restart-q');
  assert.deepEqual(row.tasks, tasks);
  assert.equal(row.habitTrackers.at(-1).attempts.length, 1);
  assert.equal(
    (await reopened.read({ type: 'stats', id, now })).value.total,
    0,
  );
  assert.equal(
    (
      await reopened.execute({
        ...request,
        type: 'remove',
        operationId: 'delete-q',
        base: result.version,
      })
    ).status,
    'committed',
  );
  assert.deepEqual(JSON.parse(raw).habitTrackers, habitTrackers.slice(0, -1));
});
