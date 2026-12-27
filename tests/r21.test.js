import { test } from 'node:test';
import assert from 'node:assert/strict';
import { intent } from '../src/habits/api.js';
import {
  quitStats,
  startInstant,
  saveHabit,
  localInput,
  dateKey,
} from '../src/habits/core.js';

const now = Date.parse('2026-12-22T12:00:05Z');
const timer = {
  id: 'q',
  version: 1,
  type: 'quit',
  name: 'Test',
  note: '',
  startedAt: '2026-12-19T10:00:00.000Z',
  attempts: [],
};
test('H-05 confirmation, empty period, rollback, gaps and deletion', () => {
  const start = Date.parse(timer.startedAt);
  const before = JSON.stringify(timer);
  for (const ms of [999, 1000, 266405000])
    assert.equal(quitStats(timer, start + ms).total, Math.floor(ms / 1000));
  assert.equal(JSON.stringify(timer), before);
  const again = intent('restart', { id: 'q' }, now);
  const list = again(again([timer]));
  const [h] = JSON.parse(JSON.stringify(list));
  assert.equal(h.attempts.length, 2);
  assert.equal(h.attempts[1].start, h.startedAt);
  assert.equal(quitStats(h, now - 1).clockError, true);
  assert.equal(quitStats(h, now - 1).total, 0);
  assert.throws(() => intent('restart', { id: 'q' }, now - 1)(list));
  const edit = (start) =>
    saveHabit(list, { ...timer, start }, 'q', now + 86401000);
  assert.throws(() => edit(localInput(now - 1000)));
  const [later] = edit(localInput(now + 86400000));
  assert.equal(quitStats(later, now + 86401000).total, 1);
  assert.equal(quitStats(later, now + 5 * 86400000).bestDays, 4);
  const remove = intent('remove', { id: 'q' });
  assert.deepEqual(remove(list), []);
  assert.throws(() => remove([]));
  assert.throws(() => saveHabit([], timer, 'q'));
});
test('H-06 DST and preserved second occurrence', () => {
  const zone = process.env.TZ;
  try {
    process.env.TZ = 'America/New_York';
    assert.throws(() => startInstant('2026-03-08T02:30', now));
    assert.equal(
      startInstant('2026-11-01T01:30', now),
      '2026-11-01T05:30:00.000Z',
    );
    const h = { ...timer, startedAt: '2026-11-01T06:30:00.123Z' };
    const rename = intent(
      'save',
      { id: 'q', fields: { type: 'quit', name: 'New' } },
      now,
    );
    for (const [date, hours] of [
      ['03-08', 23],
      ['11-01', 25],
    ]) {
      const start = new Date('2026-' + date + 'T00:00');
      const end = new Date(start);
      end.setDate(end.getDate() + 1);
      assert.equal(
        quitStats({ ...timer, startedAt: start.toISOString() }, +end).total,
        hours * 3600,
      );
    }
    process.env.TZ = 'UTC';
    assert.equal(rename([h])[0].startedAt, h.startedAt);
  } finally {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  }
});
test('H-01 queued mark uses confirmed day and fresh count', () => {
  const mark = intent('mark', { id: 'r', delta: 1 }, now);
  const h = {
    id: 'r',
    type: 'repeat',
    version: 1,
    name: 'Test',
    note: '',
    target: 2,
    logs: { [dateKey(now)]: 3 },
  };
  assert.equal(mark([h])[0].logs[dateKey(now)], 4);
});
