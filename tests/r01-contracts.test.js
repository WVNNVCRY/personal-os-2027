import test from 'node:test';
import assert from 'node:assert/strict';
import { createFinance } from '../src/finance/api.js';
import { empty, balances } from '../src/finance/core.js';
import { createHabits } from '../src/habits/api.js';
import { saveHabit } from '../src/habits/core.js';
import { version, matchesBase } from '../src/storage/contracts.js';

function fixture(area, initial) {
  let data = initial;
  let current = version('', { [area]: 0 });
  const listeners = new Set();
  return {
    listeners,
    read(key) {
      assert.equal(key, area);
      return { data, version: current };
    },
    subscribe(key, query, listener) {
      assert.equal(key, area);
      listeners.add(listener);
      return () => assert.ok(listeners.delete(listener));
    },
    execute(key, command, change) {
      assert.equal(key, area);
      if (!matchesBase(command.base, current))
        return { status: 'conflict', version: current };
      const next = change(data);
      if (next.code) return { status: 'invalid', code: next.code };
      data = next.data;
      current = version(current.resetId, {
        [area]: current.revisions[area] + 1,
      });
      for (const listener of listeners) listener(current);
      return { status: 'committed', version: current };
    },
  };
}

const query = { type: 'overview' };
for (const [scope, area, create, initial, project, apply] of [
  [
    'finance',
    'finance',
    createFinance,
    empty(),
    (state) => ({ accounts: state.accounts, balances: balances(state) }),
    (state, payload) => ({ ...state, baseCurrency: payload }),
  ],
  [
    'habits',
    'app',
    createHabits,
    { habitTrackers: [], theme: 'dark' },
    (items) => ({ items }),
    (items, payload) =>
      saveHabit(items, { name: payload, type: 'repeat', target: 1 }),
  ],
]) {
  test(
    'R01 A-01 ' + scope + ' — owner query, command and unsubscribe',
    async () => {
      const repo = fixture(area, initial);
      const api = create(repo, {
        queries: { overview: project },
        commands: { edit: apply },
      });
      const { value, version: base } = await api.read(query);
      assert.deepEqual(
        value,
        project(area === 'app' ? initial.habitTrackers : initial),
      );
      assert.throws(() => (value.items ?? value.accounts).push({}), TypeError);
      assert.throws(() => (base.revisions[area] = 1), TypeError);
      const events = [];
      const stop = api.subscribe(query, (event) => events.push(event));
      const command = {
        operationId: 'one',
        base,
        type: 'edit',
        payload: scope === 'finance' ? 'RUB' : 'Read',
      };
      const next = version('', { [area]: 1 });
      assert.deepEqual(await api.execute(command), {
        operationId: 'one',
        scope,
        status: 'committed',
        version: next,
      });
      assert.deepEqual(events, [{ scope, version: next }]);
      const fresh = await api.read(query);
      assert.deepEqual(fresh.version, next);
      if (area === 'app') {
        assert.equal(fresh.value.items[0].name, 'Read');
        assert.equal(repo.read(area).data.theme, 'dark');
      }
      stop();
      stop();
      assert.equal(repo.listeners.size, 0);
      assert.deepEqual(await api.execute({ ...command, operationId: 'two' }), {
        operationId: 'two',
        scope,
        status: 'conflict',
        version: next,
      });
      assert.equal(
        (await api.execute({ ...command, base: next, operationId: 'three' }))
          .status,
        'committed',
      );
      assert.equal(events.length, 1);
    },
  );

  test(
    'R01 A4/A5 ' + scope + ' — incompatible inputs and storage outcomes',
    async () => {
      const repo = fixture(area, initial);
      const api = create(repo, {
        queries: { overview: project },
        commands: { edit: apply },
      });
      const { version: base } = await api.read(query);
      const command = { operationId: 'id', base, type: 'edit', payload: '' };
      await assert.rejects(api.read({ type: 'constructor' }), TypeError);
      for (const patch of [
        {},
        { type: 'constructor' },
        { operationId: '' },
        { base: version('', { sport: 0 }) },
        { base: { resetId: '', revisions: { [area]: -1 } } },
      ]) {
        assert.equal(
          (await api.execute({ ...command, ...patch })).status,
          'invalid',
        );
      }
      assert.deepEqual(repo.read(area), { data: initial, version: base });
      assert.equal(
        (await api.execute({ ...command, base: version('old', { [area]: 0 }) }))
          .status,
        'conflict',
      );
      repo.execute = () => ({ status: 'failed', code: 'quota', data: initial });
      assert.deepEqual(await api.execute(command), {
        status: 'failed',
        scope,
        operationId: 'id',
        code: 'quota',
      });
      repo.execute = () => {
        throw Error('private data');
      };
      assert.deepEqual(await api.execute(command), {
        status: 'unknown',
        scope,
        operationId: 'id',
        code: 'unconfirmed',
      });
    },
  );
}

test('R01 A4 — every read area participates in base comparison', () => {
  const base = version('a', { app: 1, finance: 2 });
  assert.ok(matchesBase(base, version('a', { app: 1, finance: 2, sport: 3 })));
  assert.ok(!matchesBase(base, version('a', { app: 1, finance: 3 })));
  assert.ok(!matchesBase(base, version('a', { finance: 2 })));
  for (const n of [-1, 0.5, Number.MAX_SAFE_INTEGER + 1, '1'])
    assert.throws(() => version('', { app: n }), TypeError);
});
