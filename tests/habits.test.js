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
  targetOn,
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
test('daily streak uses calendar days, survives an unfinished today, breaks on missed days, and preserves past targets', () => {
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
  assert.equal(repeatStats(s[0], now).current, 5);
  assert.equal(targetOn(s[0], '2026-12-22'), 2);
  assert.equal(targetOn(s[0], '2026-12-23'), 1);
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

test('H-02: H4 snapshots across midnight and historical correction', () => {
  const t = new Date(2026, 11, 22, 12).getTime();
  const next = new Date(2026, 11, 23).getTime();
  let items = saveHabit([], repeat(), null, t);
  const { id } = items[0];
  const check = (time, today, total, completed, current, best) =>
    assert.deepEqual(repeatStats(items[0], time), {
      today,
      total,
      completed,
      current,
      best,
    });
  for (const [i, n] of [2, 2, 2, 0, 3, 1].entries())
    items = setCount(items, id, '2026-12-' + (17 + i), n, t);
  check(t, 1, 10, 4, 1, 3);
  items = setCount(items, id, '2026-12-20', 2, t);
  check(t, 1, 12, 5, 5, 5);
  items = validateHabits(
    JSON.parse(JSON.stringify(saveHabit(items, repeat({ target: 1 }), id, t))),
  );
  check(next - 1, 1, 12, 5, 5, 5);
  check(next, 0, 12, 5, 0, 5);
  check(new Date(2026, 11, 24), 0, 12, 5, 0, 5);
  items = increment(items, id, 1, next);
  check(next, 1, 13, 6, 1, 5);
  items = setCount(items, id, '2026-12-22', 2, next);
  check(next, 1, 14, 7, 7, 7);
  items = setCount(items, id, '2026-12-20', 0, next);
  check(next, 1, 12, 6, 3, 3);
});

test('H-03/04: local midnight, travel, short and long days', () => {
  const tz = process.env.TZ;
  try {
    process.env.TZ = 'America/New_York';
    for (const [day, from] of [
      ['2026-03-08', '2026-03-09'],
      ['2026-11-01', '2026-11-02'],
      ['2026-12-31', '2027-01-01'],
    ]) {
      const t = Date.parse(day + 'T23:59:59.999');
      const [h] = saveHabit([], repeat({ target: 1 }), null, t);
      const [edited] = saveHabit([h], repeat(), h.id, t);
      assert.deepEqual(edited.targetHistory, [{ from, target: 2 }]);
      assert.equal(targetOn(edited, dateKey(t)), 1);
      assert.equal(targetOn(edited, dateKey(t + 1)), 2);
    }
    const instant = Date.parse('2026-03-09T00:30Z');
    process.env.TZ = 'UTC';
    const [h] = saveHabit([], repeat({ target: 1 }), null, instant);
    h.logs = { '2026-03-07': 1, '2026-03-08': 1, '2026-03-09': 1 };
    const snapshot = JSON.stringify(h);
    assert.equal(repeatStats(h, instant).current, 3);
    process.env.TZ = 'America/New_York';
    assert.deepEqual(repeatStats(h, instant), {
      today: 1,
      total: 2,
      completed: 2,
      current: 2,
      best: 2,
    });
    assert.throws(() => setCount([h], h.id, '2026-03-09', 0, instant));
    process.env.TZ = 'UTC';
    assert.equal(repeatStats(h, instant).total, 3);
    assert.equal(JSON.stringify(h), snapshot);
  } finally {
    if (tz === undefined) delete process.env.TZ;
    else process.env.TZ = tz;
  }
});

test('H-03: leap day, six-day streak and year boundary', () => {
  const t = new Date(2028, 2, 1);
  const [h] = saveHabit([], repeat({ target: 1 }), null, t);
  h.logs = { '2028-02-28': 1, '2028-03-01': 1 };
  assert.equal(repeatStats(h, t).current, 1);
  assert.equal(repeatStats(h, t).best, 1);
  const [fixed] = setCount([h], h.id, '2028-02-29', 1, t);
  assert.equal(repeatStats(fixed, t).current, 3);
  assert.equal(repeatStats(fixed, t).best, 3);
  const end = dayNumber('2026-12-22');
  for (let i = 0; i < 6; i++) h.logs[dayKey(end - i)] = 1;
  assert.equal(repeatStats(h, new Date(2026, 11, 23)).current, 6);
  assert.equal(repeatStats(h, new Date(2026, 11, 24)).current, 0);
  h.logs['2026-12-31'] = 1;
  h.logs['2027-01-01'] = 1;
  assert.equal(repeatStats(h, new Date(2027, 0, 1)).current, 2);
});

test('H-08: v1 roundtrip, pending replacements and invalid histories', () => {
  const t = new Date(2026, 11, 22);
  const [h] = saveHabit([], repeat(), null, t);
  h.logs = { '2026-12-21': 1, '2026-12-22': 2 };
  const copy = validateHabits(JSON.parse(JSON.stringify([h])));
  assert.deepEqual(copy, [h]);
  assert.deepEqual(repeatStats(copy[0], t), {
    today: 2,
    total: 3,
    completed: 1,
    current: 1,
    best: 1,
  });
  const edit = (items, target, time = t) =>
    saveHabit(items, repeat({ target }), h.id, time);
  const pending = edit(edit([h], 3), 1);
  const restored = validateHabits(JSON.parse(JSON.stringify(pending)));
  const [corrected] = setCount(restored, h.id, '2026-12-21', 2, t);
  assert.equal(repeatStats(corrected, t).completed, 2);
  assert.deepEqual(corrected.targetHistory, [
    { from: '2026-12-23', target: 1 },
  ]);
  const [later] = edit([corrected], 4, new Date(2026, 11, 24));
  const [travel] = edit([later], 3, new Date(2026, 11, 23));
  assert.deepEqual(
    ['1900-01-01', '2026-12-23', '2026-12-24', '2026-12-25'].map((d) =>
      targetOn(travel, d),
    ),
    [2, 1, 3, 4],
  );
  const change = corrected.targetHistory[0];
  for (const targetHistory of [
    undefined,
    {},
    [],
    [change, change],
    [{ ...change, from: '2027-02-29' }],
    [{ ...change, target: '1' }],
    [{ ...change, target: 0 }],
    later.targetHistory.toReversed(),
  ])
    assert.throws(() => validateHabits([{ ...corrected, targetHistory }]));
  assert.throws(() => validateHabits([{ ...corrected, version: 1 }]));
  assert.throws(() => setCount([h], h.id, '2027-02-29', 1, t));
  assert.throws(() => setCount([h], h.id, '2026-12-22', 1000001, t));
});
