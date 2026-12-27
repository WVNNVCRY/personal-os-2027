import { boot, locks, abortCommit } from './fixtures/r05.js';
import 'fake-indexeddb/auto';
import {
  inspectSport,
  inspectFinance as snapshot,
  initialize,
  initializeSport,
  ready,
} from './fixtures/pre-start.js';
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { db } from '../src/finance/store.js';
import { empty } from '../src/finance/core.js';
import {
  emptySport,
  scaled,
  duration,
  fmtDuration,
  pace,
  draft,
  validateSport,
  saveEntry,
  deleteEntry,
  migrateRuns,
  queryWorkouts,
  summary,
} from '../src/sport/core.js';
import { sportSnapshot, mutateSport } from '../src/sport/store.js';
import {
  restoreLocalData,
  resetLocalData,
  APP_STORAGE_KEY,
} from '../src/storage/reset.js';
const now = Date.parse('2026-12-24T12:00:00Z');
const run = (fields = {}) => ({
  type: 'run',
  title: 'Пробежка',
  date: '2026-12-01',
  distance: '5,125',
  duration: '25:00',
  runKind: 'easy',
  notes: '',
  avgHr: '145',
  elevation: '0',
  feeling: '4',
  ...fields,
});
const strength = (fields = {}) => ({
  type: 'strength',
  title: 'Силовая',
  date: '2026-12-02',
  duration: '40:00',
  notes: '',
  exercises: [
    {
      id: 'ex',
      name: 'Жим',
      unit: 'reps',
      sets: [
        { value: '10', weight: '20.5' },
        { value: '8', weight: '22' },
      ],
    },
    {
      id: 'hold',
      name: 'Планка',
      unit: 'seconds',
      sets: [{ value: '60', weight: '0' }],
    },
    {
      id: 'body',
      name: 'Отжимания',
      unit: 'reps',
      sets: [
        { value: '12', weight: '0' },
        { value: '8', weight: '' },
      ],
    },
  ],
  ...fields,
});
beforeEach(async () => {
  await db.open();
});
afterEach(async () => {
  await db.delete();
});
test('sport decimal units, durations and pace format without decimal minutes or :60', () => {
  assert.equal(scaled('5,125', 1000, 'distance'), 5125);
  assert.equal(scaled('0', 1, 'gain'), 0);
  assert.equal(scaled('', 1000, 'weight', true), null);
  assert.equal(duration('90:01'), 5401);
  assert.equal(duration('1:02:03'), 3723);
  assert.equal(duration('', true), null);
  assert.equal(fmtDuration(3599.8), '1:00:00');
  assert.equal(fmtDuration(null), '—');
  assert.equal(pace(1000, 359.8), '6:00 /км');
  assert.equal(pace(null, 0), '—');
  for (const x of ['x', '-1', '1.0001', '1e3', '999999999999'])
    assert.throws(() => scaled(x, 1000, 'number'));
  for (const x of ['25', '0:00', '1:60', '1:60:00', '9999:00:00'])
    assert.throws(() => duration(x));
});
test('run and strength CRUD uses immutable facts, exact sets, separate metrics and guarded editing/deletion', () => {
  let s = saveEntry(emptySport(), run(), null, null, false, now);
  const first = s.workouts[0];
  assert.equal(first.distanceM, 5125);
  assert.equal(first.elevationM, 0);
  s = saveEntry(s, strength(), null, null, false, now);
  const metrics = summary(s.workouts);
  assert.equal(metrics.runSec, 1500);
  assert.equal(metrics.strengthCount, 1);
  assert.equal(metrics.tonnageG, 381000);
  assert.equal(metrics.pace, pace(5125, 1500));
  const before = structuredClone(s);
  const next = saveEntry(
    s,
    run({ distance: '10', duration: '50:00' }),
    first.id,
    first,
    false,
    now,
  );
  assert.deepEqual(s, before);
  assert.equal(next.workouts[0].id, first.id);
  assert.equal(summary(next.workouts).distanceM, 10000);
  assert.throws(
    () => saveEntry(next, run(), first.id, first, false, now),
    /другой вкладке/,
  );
  assert.throws(() => deleteEntry(next, first.id, first), /другой вкладке/);
  assert.throws(() => deleteEntry(s, 'missing'), /больше не существует/);
  assert.equal(
    deleteEntry(next, first.id, next.workouts[0]).workouts.length,
    1,
  );
  assert.deepEqual(draft(s.workouts[1]).exercises[0].sets, [
    { value: '10', weight: '20.5' },
    { value: '8', weight: '22' },
  ]);
  assert.equal(draft().type, 'run');
});
test('sport entries reject missing/invalid inputs and unsupported exercise units; templates are explicit reusable copies', () => {
  for (const fields of [
    run({ date: '2026-02-30' }),
    run({ date: '2027-01-01' }),
    run({ distance: '0' }),
    run({ title: ' ' }),
    run({ title: 'a'.repeat(301) }),
    run({ notes: 'a'.repeat(4001) }),
    run({ avgHr: '301' }),
    run({ avgHr: '-2' }),
    run({ elevation: '1.2' }),
    run({ feeling: '6' }),
    run({ runKind: 'bad' }),
    strength({ exercises: [] }),
    strength({
      exercises: [
        { id: 'x', name: '', unit: 'reps', sets: [{ value: '1', weight: '' }] },
      ],
    }),
    strength({
      exercises: [
        {
          id: 'x',
          name: 'Жим',
          unit: 'bad',
          sets: [{ value: '1', weight: '' }],
        },
      ],
    }),
    strength({
      exercises: [
        {
          id: 'x',
          name: 'Жим',
          unit: 'reps',
          sets: [{ value: '', weight: '' }],
        },
      ],
    }),
  ])
    assert.throws(() =>
      saveEntry(emptySport(), fields, null, null, false, now),
    );
  let s = saveEntry(emptySport(), strength(), null, null, true, now);
  const t = s.templates[0];
  assert.equal(t.date, null);
  assert.equal(t.feeling, null);
  assert.throws(
    () => saveEntry(s, strength({ title: 'силовая' }), null, null, true, now),
    /названием/,
  );
  s = saveEntry(s, { ...draft(t), date: '2026-12-24' }, null, null, false, now);
  assert.equal(s.workouts[0].exercises[0].sets[0].weightG, 20500);
  assert.notEqual(s.workouts[0].id, t.id);
  const changed = saveEntry(
    s,
    strength({ title: 'Обновлённый шаблон' }),
    t.id,
    t,
    true,
    now,
  );
  assert.equal(changed.workouts[0].title, 'Силовая');
  assert.equal(
    deleteEntry(changed, t.id, changed.templates[0], true).workouts.length,
    1,
  );
  const minimal = saveEntry(
    emptySport(),
    run({ distance: '', duration: '', avgHr: '', elevation: '', feeling: '' }),
    null,
    null,
    true,
    now,
  ).templates[0];
  assert.equal(minimal.durationSec, null);
  assert.equal(minimal.avgHr, null);
});
test('legacy migration preserves every raw record without inventing dates, distances, exercises or future facts', () => {
  const raw = [
    {
      id: 'a',
      kind: 'Бег',
      km: '5.2',
      minutes: '25.5',
      note: 'Лёгкая',
      date: '2026-01-02',
    },
    { id: 'a', kind: 'Силовая', minutes: 40, km: 99, date: 'bad' },
    null,
    { kind: 'Мобильность', minutes: 10 },
    { kind: 'Бег', km: 0, minutes: 0 },
    { kind: 'Другое', date: '2027-01-01' },
  ];
  const s = migrateRuns(raw);
  assert.equal(s.workouts.length, 6);
  assert.equal(new Set(s.workouts.map((w) => w.id)).size, 6);
  assert.equal(s.migration.count, 6);
  assert.equal(s.workouts[0].durationSec, 1530);
  assert.equal(s.workouts[1].distanceM, null);
  assert.equal(s.workouts[1].date, null);
  assert.equal(draft(s.workouts[1]).date, '');
  const classified = saveEntry(
    s,
    {
      ...draft(s.workouts[2]),
      type: 'run',
      title: 'Уточнено',
      date: '2026-12-01',
      distance: '2',
      duration: '10:00',
    },
    s.workouts[2].id,
    s.workouts[2],
    false,
    now,
  );
  assert.equal(classified.workouts[2].type, 'run');
  assert.deepEqual(classified.workouts[2].legacy, { value: null });
  assert.deepEqual(s.workouts[1].exercises, []);
  assert.deepEqual(s.workouts[1].legacy, raw[1]);
  assert.equal(s.workouts[2].type, 'other');
  assert.equal(s.workouts[4].distanceM, null);
  assert.equal(s.workouts[5].date, '2027-01-01');
  assert.throws(() => migrateRuns({}));
  assert.deepEqual(migrateRuns().workouts, []);
  const edited = saveEntry(
    s,
    { ...draft(s.workouts[4]), date: '2026-12-01' },
    s.workouts[4].id,
    s.workouts[4],
    false,
    now,
  );
  assert.equal(edited.workouts[4].durationSec, null);
  assert.equal(summary(s.workouts).runSec, 1530);
  assert.equal(summary(s.workouts).strengthCount, 1);
});
test('journal filters combine by type, dates and normalized title/notes/exercise search without changing totals', () => {
  let s = saveEntry(
    emptySport(),
    run({ title: 'Зелёный парк' }),
    null,
    null,
    false,
    now,
  );
  s = saveEntry(s, strength(), null, null, false, now);
  const original = structuredClone(s);
  assert.equal(
    queryWorkouts(s, {
      type: 'run',
      from: '2026-12-01',
      to: '2026-12-01',
      search: 'ЗЕЛЕНЫЙ  парк',
    }).length,
    1,
  );
  assert.equal(queryWorkouts(s, { search: 'ЖИМ' }).length, 1);
  assert.equal(queryWorkouts(s, { type: 'run', search: 'ЖИМ' }).length, 0);
  assert.equal(queryWorkouts(s, { from: '2026-12-03' }).length, 0);
  for (const f of [
    { from: 'bad' },
    { to: 'bad' },
    { from: '2026-12-02', to: '2026-12-01' },
  ])
    assert.throws(() => queryWorkouts(s, f));
  assert.deepEqual(s, original);
});
test('sport backup validation rejects corrupt snapshots before any writes', () => {
  const valid = saveEntry(emptySport(), strength(), null, null, false, now);
  const entry = valid.workouts[0];
  for (const s of [
    null,
    {},
    { ...valid, version: 2 },
    { ...valid, migration: { count: -1 } },
    { ...valid, workouts: [entry, entry] },
    { ...valid, workouts: [{ ...entry, id: '' }] },
    { ...valid, workouts: [{ ...entry, type: 'bad' }] },
    { ...valid, workouts: [{ ...entry, date: '2026-02-30' }] },
    { ...valid, workouts: [{ ...entry, durationSec: 0 }] },
    { ...valid, workouts: [{ ...entry, distanceM: 3 }] },
    { ...valid, workouts: [{ ...entry, avgHr: 301 }] },
    { ...valid, workouts: [{ ...entry, elevationM: -1 }] },
    { ...valid, workouts: [{ ...entry, feeling: 0 }] },
    {
      ...valid,
      workouts: [
        { ...entry, exercises: [{ ...entry.exercises[0], sets: [] }] },
      ],
    },
    {
      ...valid,
      workouts: [
        {
          ...entry,
          exercises: [
            { ...entry.exercises[0], sets: [{ value: 1, weightG: -1 }] },
          ],
        },
      ],
    },
    {
      ...valid,
      workouts: [
        { ...entry, exercises: [entry.exercises[0], entry.exercises[0]] },
      ],
    },
  ])
    assert.throws(() => validateSport(s));
  assert.throws(
    () =>
      validateSport({
        ...valid,
        workouts: [{ ...entry, type: 'run', distanceM: 5000, runKind: 'easy' }],
      }),
    /Подходы/,
  );
});
test('sport initialization is one-time, writes are atomic, conflicts use latest state and failed writes retain data', async () => {
  await initialize({});
  const legacy = [{ id: 'old', kind: 'Бег', km: 5, minutes: 25 }];
  const first = await initializeSport(legacy);
  assert.equal(first.workouts.length, 1);
  assert.deepEqual(await initializeSport([...legacy, ...legacy]), first);
  await ready();
  assert.deepEqual(await sportSnapshot(), first);
  await assert.rejects(
    mutateSport(() => {
      throw Error('failure');
    }),
  );
  assert.deepEqual(await sportSnapshot(), first);
  const entry = (
    await mutateSport((s) => saveEntry(s, run(), null, null, false, now))
  ).workouts.at(-1);
  await mutateSport((s) =>
    saveEntry(
      s,
      run({ title: 'Новый заголовок' }),
      entry.id,
      entry,
      false,
      now,
    ),
  );
  await assert.rejects(
    mutateSport((s) => deleteEntry(s, entry.id, entry)),
    /другой вкладке/,
  );
  await db.sport.clear();
  await assert.rejects(sportSnapshot());
  await assert.rejects(mutateSport((s) => s));
  assert.equal(await db.sport.count(), 0);
  await db.delete();
  await ready();
  assert.equal(
    (await mutateSport((s) => saveEntry(s, run(), null, null, false, now)))
      .workouts.length,
    1,
  );
});
test('combined backup/reset transaction protects finance, sport and LocalStorage on invalid input, storage failure or abort', async () => {
  const values = new Map();
  let onWrite = () => {};
  const storage = {
    getItem: (k) => values.get(k) ?? null,
    setItem: (k, v) => {
      onWrite();
      values.set(k, v);
    },
    removeItem: (k) => values.delete(k),
  };
  const app = await boot(storage);
  const sport = saveEntry(emptySport(), run(), null, null, false, now);
  await restoreLocalData({ ...app, tasks: [] }, empty(), sport, storage, {
    locks,
  });
  assert.deepEqual(await sportSnapshot(), sport);
  const before = await snapshot(),
    old = storage.getItem(APP_STORAGE_KEY);
  await assert.rejects(
    restoreLocalData({ ...app }, empty(), { version: 9 }, storage, { locks }),
  );
  assert.equal(storage.getItem(APP_STORAGE_KEY), old);
  onWrite = () => {
    throw Error('storage fail');
  };
  await assert.rejects(resetLocalData({ ...app }, storage, { locks }));
  assert.deepEqual(await sportSnapshot(), sport);
  assert.deepEqual(await snapshot(), before);
  onWrite = () => {
    onWrite = () => {};
    abortCommit();
  };
  await assert.rejects(resetLocalData({ ...app }, storage, { locks }));
  assert.equal(storage.getItem(APP_STORAGE_KEY), old);
  assert.deepEqual(await inspectSport(), sport);
  onWrite = () => {};
  await resetLocalData({ ...app }, storage, { locks });
  assert.deepEqual(await sportSnapshot(), emptySport());
  assert.deepEqual(await snapshot(), empty());
});

test('oversized aggregate sports values cannot silently lose integer precision', () => {
  const s = saveEntry(emptySport(), strength(), null, null, false, now);
  const tooLarge = {
    ...s,
    workouts: [
      {
        ...s.workouts[0],
        exercises: Array.from({ length: 10 }, (_, i) => ({
          id: String(i),
          name: 'Тест',
          unit: 'reps',
          sets: Array.from({ length: 100 }, () => ({
            value: 100000,
            weightG: 100000000,
          })),
        })),
      },
    ],
  };
  assert.throws(() => validateSport(tooLarge), /Слишком большой итог/);
  assert.throws(
    () => validateSport({ ...s, workouts: [], templates: tooLarge.workouts }),
    /Слишком большой итог/,
  );
});
