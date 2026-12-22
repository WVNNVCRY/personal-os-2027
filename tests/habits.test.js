import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  dateKey,
  dayNumber,
  dayKey,
  localInput,
  saveHabit,
  validateHabits,
  setCount,
  increment,
  repeatStats,
  elapsed,
  quitStats,
  restart,
} from '../src/habits/core.js';
const now = Date.parse('2026-12-22T12:00:00Z');
const repeat = (extra = {}) => ({
  type: 'repeat',
  name: 'Читать',
  note: '',
  target: '2',
  ...extra,
});
const quit = (extra = {}) => ({
  type: 'quit',
  name: 'Без курения',
  note: '',
  start: localInput(now - 3 * 86400000 - 3661000),
  ...extra,
});
test('repeat counts support multiple repetitions, undo and date corrections without mutating earlier snapshots', () => {
  let s = saveHabit([], repeat(), null, now);
  const id = s[0].id,
    original = structuredClone(s);
  s = increment(s, id, 1, now);
  assert.deepEqual(original[0].logs, {});
  assert.equal(repeatStats(s[0], now).today, 1);
  assert.equal(repeatStats(s[0], now).current, 0);
  s = increment(s, id, 1, now);
  assert.deepEqual(repeatStats(s[0], now), {
    today: 2,
    total: 2,
    completed: 1,
    current: 1,
    best: 1,
  });
  s = increment(s, id, -1, now);
  assert.equal(repeatStats(s[0], now).completed, 0);
  s = setCount(s, id, dateKey(now), '0', now);
  assert.deepEqual(s[0].logs, {});
  s = increment(s, id, -1, now);
  assert.deepEqual(s[0].logs, {});
  assert.throws(() => setCount(s, id, '2026-02-31', 1, now));
  assert.throws(() => setCount(s, id, '2027-01-01', 1, now), /Будущие/);
  assert.throws(() => setCount(s, id, '2026-12-20', 1.5, now));
  assert.throws(() => setCount(s, 'missing', '2026-12-20', 1, now));
  assert.throws(() => increment(s, id, 2, now));
  assert.throws(() => increment(s, 'missing', 1, now));
});
test('daily streak uses calendar days, survives an unfinished today, breaks on missed days, and recalculates target', () => {
  let s = saveHabit([], repeat(), null, now),
    id = s[0].id;
  for (const date of ['2026-12-17', '2026-12-18', '2026-12-19', '2026-12-21'])
    s = setCount(s, id, date, '2', now);
  assert.equal(repeatStats(s[0], now).best, 3);
  assert.equal(repeatStats(s[0], now).current, 1);
  s = setCount(s, id, '2026-12-20', 2, now);
  assert.equal(repeatStats(s[0], now).current, 5);
  s = setCount(s, id, '2026-12-22', 1, now);
  assert.equal(repeatStats(s[0], now).current, 5);
  s = saveHabit(s, repeat({ target: '1', name: 'Чтение' }), id, now);
  assert.equal(s[0].id, id);
  assert.equal(repeatStats(s[0], now).current, 6);
  assert.equal(repeatStats(s[0], now + 2 * 86400000).current, 0);
  const future = { ...s[0], logs: { ...s[0].logs, '2027-01-01': 50 } };
  assert.equal(repeatStats(future, now).total, 11);
});
test('local day boundaries and DST do not turn consecutive calendar days into a missed day', () => {
  const tz = process.env.TZ;
  try {
    process.env.TZ = 'America/New_York';
    const t = Date.parse('2026-03-09T00:30:00-04:00');
    assert.equal(dateKey(t), '2026-03-09');
    assert.equal(dateKey(Date.parse('2026-03-09T00:30:00Z')), '2026-03-08');
    let s = saveHabit([], repeat({ target: '1' }), null, t);
    for (const date of ['2026-03-07', '2026-03-08', '2026-03-09'])
      s = setCount(s, s[0].id, date, 1, t);
    assert.equal(repeatStats(s[0], t).current, 3);
    assert.equal(dayKey(dayNumber('2026-03-09') - 1), '2026-03-08');
    assert.throws(
      () => saveHabit([], quit({ start: '2026-03-08T02:30:00' }), null, t),
      /существующие/,
    );
  } finally {
    if (tz === undefined) delete process.env.TZ;
    else process.env.TZ = tz;
  }
});
test('quit timer derives elapsed time from persisted instants and keeps completed periods on restart', () => {
  let s = saveHabit([], quit(), null, now),
    id = s[0].id;
  assert.deepEqual(elapsed(s[0].startedAt, now), {
    days: 3,
    hours: 1,
    minutes: 1,
    seconds: 1,
    total: 262861,
  });
  const copy = JSON.parse(JSON.stringify(s));
  assert.equal(quitStats(copy[0], now + 5000).seconds, 6);
  assert.equal(quitStats(copy[0], now).bestDays, 3);
  s = restart(s, id, now);
  assert.equal(quitStats(s[0], now).total, 0);
  assert.equal(quitStats(s[0], now).bestDays, 3);
  assert.equal(s[0].attempts.length, 1);
  s = saveHabit(
    s,
    quit({ name: 'Новое название', start: localInput(now) }),
    id,
    now,
  );
  assert.equal(s[0].attempts.length, 1);
  assert.equal(s[0].startedAt, new Date(now).toISOString());
  assert.throws(
    () => saveHabit(s, quit({ start: localInput(now - 1000) }), id, now),
    /пересекаются/,
  );
  assert.throws(() => restart(s, id, now - 1000));
  assert.throws(() => restart(s, 'missing', now));
  assert.throws(() => setCount(s, id, dateKey(now), 1, now));
  assert.equal(elapsed(new Date(now + 1000).toISOString(), now).total, 0);
});
test('habit validation rejects invalid imports and invalid form values before saving', () => {
  const s = saveHabit([], repeat(), null, now),
    q = saveHabit([], quit(), null, now);
  for (const value of [
    null,
    {},
    [null],
    [...s, ...s],
    [{ ...s[0], name: '' }],
    [{ ...s[0], version: 5 }],
    [{ ...s[0], type: 'other' }],
    [{ ...s[0], note: 'x'.repeat(2001) }],
    [{ ...s[0], target: '2' }],
    [{ ...s[0], logs: { '2026-12-20': '2' } }],
    [{ ...s[0], logs: [] }],
    [{ ...s[0], logs: { '2026-02-30': 1 } }],
    [{ ...q[0], startedAt: '2026-02-31T12:00:00.000Z' }],
    [
      {
        ...q[0],
        attempts: [{ start: 'bad', end: new Date(now).toISOString() }],
      },
    ],
    [{ ...q[0], attempts: null }],
  ])
    assert.throws(() => validateHabits(value));
  for (const target of ['0', '-1', '1.2', '1000001', 'oops'])
    assert.throws(() => saveHabit([], repeat({ target }), null, now));
  assert.throws(() => saveHabit(s, repeat(), 'missing', now));
  assert.throws(() => saveHabit(s, quit(), s[0].id, now));
  assert.throws(() =>
    saveHabit([], quit({ start: localInput(now + 1000) }), null, now),
  );
  assert.throws(() => saveHabit([], quit({ start: 'not a date' }), null, now));
  assert.deepEqual(validateHabits([]), []);
});
