import 'fake-indexeddb/auto';
import { ready } from './fixtures/pre-start.js';
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { db, mutate, snapshot } from '../src/finance/store.js';
import { empty } from '../src/finance/core.js';
import { refreshRates } from '../src/finance/rates-service.js';
import {
  DAY,
  MIN_INTERVAL,
  setManualQuotes,
  setRateMode,
} from '../src/finance/rates.js';
const time = Date.now();
const body = () => ({
  result: 'success',
  base_code: 'USD',
  rates: { USD: 1, RUB: 100, EUR: 0.8 },
  time_last_update_unix: Math.floor((time - 1000) / 1000),
  time_next_update_unix: Math.floor((time + DAY) / 1000),
});
const response = () => ({ ok: true, json: async () => body() });
beforeEach(async () => {
  await db.open();
  await ready();
});
afterEach(async () => {
  await db.delete();
});

test('requests deduplicate, cache daily data and preserve concurrent financial writes', async () => {
  let release, started;
  const ready = new Promise((resolve) => (started = resolve));
  let calls = 0;
  const fetcher = async () => {
    calls++;
    started();
    await new Promise((resolve) => (release = resolve));
    return response();
  };
  const a = refreshRates({ fetcher, now: () => time }),
    b = refreshRates({ fetcher, now: () => time });
  assert.strictEqual(a, b);
  await ready;
  await mutate((s) => ({
    ...s,
    categories: [{ id: 'new', name: 'Concurrent edit' }],
  }));
  release();
  const result = await a;
  assert.equal(result.updated, true);
  assert.equal(result.state.rates.RUB, '1');
  assert.equal(result.state.categories.length, 1);
  await refreshRates({ fetcher, now: () => time + 2 * MIN_INTERVAL });
  assert.equal(calls, 1);
  const offline = await refreshRates({
    force: true,
    online: false,
    fetcher,
    now: () => time + DAY,
  });
  assert.equal(offline.updated, false);
  assert.equal(calls, 1);
});
test('failures leave cached values and history intact and apply retry backoff', async () => {
  await refreshRates({ fetcher: async () => response(), now: () => time });
  const before = await snapshot();
  let calls = 0;
  const failed = await refreshRates({
    force: true,
    fetcher: async () => {
      calls++;
      throw Error('fixture offline');
    },
    now: () => time + 2 * MIN_INTERVAL,
  });
  assert.equal(calls, 2);
  assert.deepEqual(failed.state.rates, before.rates);
  assert.deepEqual(failed.state.operations, before.operations);
  assert.ok(failed.state.fx.error);
  await refreshRates({
    fetcher: async () => {
      throw Error('must not fetch');
    },
    now: () => time + 3 * MIN_INTERVAL,
  });
});
for (const action of ['manual', 'reset'])
  test(`late network response cannot overwrite ${action}`, async () => {
    let release, started;
    const ready = new Promise((resolve) => (started = resolve));
    const pending = refreshRates({
      now: () => time,
      fetcher: async () => {
        started();
        await new Promise((resolve) => (release = resolve));
        return response();
      },
    });
    await ready;
    if (action === 'manual')
      await mutate((s) =>
        setManualQuotes(setRateMode(s, 'manual'), { USD: 90, EUR: 99 }, time),
      );
    else await mutate(() => empty());
    release();
    const result = await pending;
    assert.equal(result.updated, false);
    if (action === 'manual') assert.equal(result.state.rates.EUR, '99');
    else assert.deepEqual(result.state, empty());
  });
test('manual mode and request cooldown do not call providers', async () => {
  await mutate((s) => setManualQuotes(s, { USD: 100, EUR: 125 }, time));
  await refreshRates({
    force: true,
    fetcher: () => {
      throw Error('should not fetch');
    },
    now: () => time,
  });
  await mutate((s) => ({
    ...setRateMode(s, 'auto'),
    fx: { ...s.fx, mode: 'auto', lastAttemptAt: time },
  }));
  const result = await refreshRates({
    force: true,
    fetcher: () => {
      throw Error('should not fetch');
    },
    now: () => time + 1000,
  });
  assert.equal(result.updated, false);
});

test('R04 A-03 late response from a prior generation cannot reuse a matching mode and request ID', async () => {
  const started = Promise.withResolvers(),
    reply = Promise.withResolvers();
  const pending = refreshRates({
    force: true,
    now: () => time,
    fetcher: () => {
      started.resolve();
      return reply.promise;
    },
  });
  await started.promise;
  const claim = await db.state.get('main');
  const { storage } = await import('./fixtures/pre-start.js');
  const { appKey } = await import('./fixtures/r02.js');
  const app = JSON.parse(storage.getItem(appKey));
  const resetId = 'synthetic-replacement';
  await db.meta.update('control', { resetId });
  storage.setItem(appKey, JSON.stringify({ ...app, resetId }));
  reply.resolve(response());
  const result = await pending;
  assert.equal(result.updated, false);
  assert.deepEqual(await db.state.get('main'), claim);
});

// A-03. The UI queued a refresh on the old snapshot. Before its first
// transaction runs, replacement clears fx and returns auto mode to the default.
test('R04 the very first FX claim after Reset refuses the previous screen generation', async () => {
  const source = await snapshot();
  const { storage } = await import('./fixtures/pre-start.js');
  const { appKey } = await import('./fixtures/r02.js');
  const resetId = crypto.randomUUID();
  const app = { ...JSON.parse(storage.getItem(appKey)), resetId };
  const row = { id: 'main', data: empty(), revision: 0, lastOperationId: null };
  await db.transaction('rw', db.meta, db.state, async () => {
    await db.meta.update('control', { resetId });
    await db.state.put(row);
    storage.setItem(appKey, JSON.stringify(app));
  });
  let calls = 0;
  const result = await refreshRates({
    source,
    force: true,
    now: () => time,
    fetcher: () => {
      calls++;
      throw Error('synthetic offline');
    },
  });
  assert.equal(result.updated, false);
  assert.equal(calls, 0);
  assert.deepEqual(await db.state.get('main'), row);
});

test('R04 a late provider failure after Reset does not stamp fx.error or advance revision', async () => {
  const started = Promise.withResolvers(),
    reply = Promise.withResolvers();
  const pending = refreshRates({
    force: true,
    now: () => time,
    fetcher: () => {
      started.resolve();
      return reply.promise;
    },
  });
  await started.promise;
  const { storage } = await import('./fixtures/pre-start.js');
  const { appKey } = await import('./fixtures/r02.js');
  const resetId = crypto.randomUUID();
  const row = { id: 'main', data: empty(), revision: 0, lastOperationId: null };
  await db.meta.update('control', { resetId });
  await db.state.put(row);
  storage.setItem(
    appKey,
    JSON.stringify({ ...JSON.parse(storage.getItem(appKey)), resetId }),
  );
  reply.reject(Error('synthetic timeout'));
  const result = await pending;
  assert.equal(result.updated, false);
  assert.deepEqual(await db.state.get('main'), row);
});

test('R04 the initial rate transaction refuses a changed token even before the provider opens', async () => {
  const source = await snapshot();
  await mutate((current) => ({
    ...current,
    fx: { ...current.fx, mode: 'auto', revision: 'newer-request' },
  }));
  const before = await db.state.get('main');
  let attempts = 0;
  const result = await refreshRates({
    source,
    force: true,
    now: () => time,
    fetcher: () => {
      attempts++;
      return response();
    },
  });
  assert.equal(result.updated, false);
  assert.equal(attempts, 0);
  assert.deepEqual(await db.state.get('main'), before);
});

test('R04 an outstanding provider request in a retired generation cannot absorb a fresh manual request', async () => {
  const previous = await snapshot();
  const started = Promise.withResolvers(),
    reply = Promise.withResolvers();
  const old = refreshRates({
    source: previous,
    force: true,
    now: () => time,
    fetcher: () => {
      started.resolve();
      return reply.promise;
    },
  });
  await started.promise;
  const { storage } = await import('./fixtures/pre-start.js');
  const { appKey } = await import('./fixtures/r02.js');
  const resetId = crypto.randomUUID();
  await db.meta.update('control', { resetId });
  await db.state.put({
    id: 'main',
    data: empty(),
    revision: 0,
    lastOperationId: null,
  });
  storage.setItem(
    appKey,
    JSON.stringify({ ...JSON.parse(storage.getItem(appKey)), resetId }),
  );
  const source = await snapshot();
  const current = refreshRates({
    source,
    force: true,
    now: () => time,
    fetcher: async () => response(),
  });
  try {
    assert.notEqual(current, old);
    const latest = await current;
    assert.equal(latest.updated, true);
  } finally {
    reply.reject(Error('synthetic offline'));
  }
  const before = await db.state.get('main');
  assert.equal((await old).updated, false);
  assert.deepEqual(await db.state.get('main'), before);
  assert.equal(before.revision, 2);
});

test('R18 late provider failure after manual change aborts before Dexie put', async () => {
  let release;
  const started = Promise.withResolvers();
  const pending = refreshRates({
    now: () => time,
    fetcher: async () => {
      if (release) throw Error('offline');
      started.resolve();
      await new Promise((resolve) => {
        release = resolve;
      });
      throw Error('offline');
    },
  });
  await started.promise;
  await mutate((s) => setManualQuotes(s, { USD: 99, EUR: 110 }, time));
  const expected = await snapshot();
  const writes = [];
  const record = () => {
    writes.push('put');
  };
  db.state.hook('updating', record);
  try {
    release();
    const result = await pending;
    assert.equal(result.updated, false);
    assert.deepEqual(result.state, expected);
    assert.deepEqual(writes, []);
  } finally {
    db.state.hook('updating').unsubscribe(record);
  }
});

test('Checkpoint 03: a slower provider cannot advance the journal after another tab claims the next revision', async () => {
  const { refreshRates: otherTab } =
    await import('../src/finance/rates-service.js?otherTab');
  const start = Promise.withResolvers(),
    reply = Promise.withResolvers();
  const first = refreshRates({
    source: await snapshot(),
    online: true,
    force: true,
    now: () => time,
    fetcher: () => {
      start.resolve();
      return reply.promise;
    },
  });
  await Promise.race([
    start.promise,
    first.then(() => assert.fail('expected a claim')),
  ]);
  try {
    const latest = await otherTab({
      source: await snapshot(),
      online: true,
      force: true,
      now: () => time + 2 * MIN_INTERVAL,
      fetcher: async () => response(),
    });
    assert.equal(latest.updated, true);
    const row = await db.state.get('main');
    reply.resolve(response());
    assert.equal((await first).updated, false);
    assert.deepEqual(await db.state.get('main'), row);
  } finally {
    reply.resolve(response());
    await first;
  }
});
