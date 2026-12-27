import 'fake-indexeddb/auto';
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { db, initialize, mutate, snapshot } from '../src/finance/store.js';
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
  await initialize({});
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
