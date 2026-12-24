import { dateKey, dayNumber } from '../habits/core.js';
export const kinds = {
  run: 'Бег',
  strength: 'Силовая',
  mobility: 'Мобильность',
  other: 'Другое',
};
export const runKinds = {
  easy: 'Лёгкая',
  tempo: 'Темповая',
  long: 'Длительная',
  intervals: 'Интервалы',
  other: 'Другая',
};
export const emptySport = () => ({
  version: 1,
  workouts: [],
  templates: [],
  migration: { count: 0 },
});
const fail = (message) => {
  throw Error(message);
};
const id = () => crypto.randomUUID();
const text = (value, limit, required = false) => {
  const s = String(value ?? '').trim();
  if ((required && !s) || s.length > limit)
    fail(`Текст: ${required ? 'от 1 до' : 'до'} ${limit} символов`);
  return s;
};
export function scaled(value, factor, label, optional = false) {
  const s = String(value ?? '')
    .trim()
    .replace(',', '.');
  if (!s && optional) return null;
  const digits = Math.log10(factor);
  if (
    !(digits ? new RegExp(`^\\d+(?:\\.\\d{1,${digits}})?$`) : /^\d+$/).test(s)
  )
    fail(`Проверьте ${label}`);
  const [whole, fraction = ''] = s.split('.');
  const n = Number(whole) * factor + Number(fraction.padEnd(digits, '0'));
  if (!Number.isSafeInteger(n) || n < 0 || n > 100000000)
    fail(`Проверьте ${label}`);
  return n;
}
export function duration(value, optional = false) {
  const s = String(value ?? '').trim();
  if (!s && optional) return null;
  if (!/^\d{1,4}:\d{2}(:\d{2})?$/.test(s)) fail('Время: мм:сс или чч:мм:сс');
  const p = s.split(':').map(Number);
  if (p.at(-1) > 59 || (p.length === 3 && p[1] > 59))
    fail('Минуты и секунды после двоеточия — от 00 до 59');
  const n = p.length === 2 ? p[0] * 60 + p[1] : p[0] * 3600 + p[1] * 60 + p[2];
  if (n <= 0 || n > 604800)
    fail('Укажите положительную длительность до 7 дней');
  return n;
}
export function fmtDuration(n) {
  if (n === null || n === undefined) return '—';
  const s = Math.round(n),
    pad = (n) => String(n).padStart(2, '0');
  return s >= 3600
    ? `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`
    : `${Math.floor(s / 60)}:${pad(s % 60)}`;
}
export function pace(meters, seconds) {
  return meters > 0 && seconds > 0
    ? `${fmtDuration((seconds * 1000) / meters)} /км`
    : '—';
}
function int(n, min = 0, max = 100000000) {
  return Number.isSafeInteger(n) && n >= min && n <= max;
}
function validDate(date) {
  try {
    dayNumber(date);
    return true;
  } catch {
    return false;
  }
}
function validateEntry(w, template = false) {
  if (
    !w ||
    typeof w.id !== 'string' ||
    !w.id ||
    !Object.hasOwn(kinds, w.type) ||
    typeof w.title !== 'string' ||
    !w.title.trim() ||
    w.title.length > 300 ||
    typeof w.notes !== 'string' ||
    w.notes.length > 4000
  )
    fail('Неверная запись спорта');
  if (!template && !(validDate(w.date) || (w.legacy && w.date === null)))
    fail('Неверная дата тренировки');
  if (w.durationSec !== null && !int(w.durationSec, 1, 604800))
    fail('Неверная длительность');
  if (w.distanceM !== null && !int(w.distanceM, 1)) fail('Неверная дистанция');
  if (
    w.type === 'run' &&
    (!Object.hasOwn(runKinds, w.runKind) ||
      (!template && !w.legacy && (!w.distanceM || !w.durationSec)))
  )
    fail('Для пробежки нужны дистанция и время');
  if (w.type !== 'run' && w.distanceM !== null)
    fail('Дистанция доступна только бегу');
  if (w.avgHr !== null && !int(w.avgHr, 1, 300)) fail('Пульс: от 1 до 300');
  if (w.elevationM !== null && !int(w.elevationM, 0, 100000))
    fail('Проверьте набор высоты');
  if (w.feeling !== null && !int(w.feeling, 1, 5))
    fail('Самочувствие: от 1 до 5');
  if (
    !Array.isArray(w.exercises) ||
    w.exercises.length > 100 ||
    new Set(w.exercises.map((e) => e.id)).size !== w.exercises.length
  )
    fail('Неверный список упражнений');
  for (const e of w.exercises) {
    if (
      !e.id ||
      typeof e.name !== 'string' ||
      !e.name.trim() ||
      e.name.length > 120 ||
      !['reps', 'seconds'].includes(e.unit) ||
      !Array.isArray(e.sets) ||
      !e.sets.length ||
      e.sets.length > 100
    )
      fail('Проверьте упражнение и подходы');
    for (const s of e.sets)
      if (!int(s.value, 1, 100000) || (s.weightG !== null && !int(s.weightG)))
        fail('Проверьте повторы, секунды и вес подхода');
  }
  if (w.type !== 'strength' && w.exercises.length)
    fail('Подходы доступны только силовой');
  if (w.type === 'strength' && !w.legacy && !w.exercises.length)
    fail('Добавьте хотя бы одно упражнение');
  return w;
}
export function validateSport(s) {
  if (
    !s ||
    s.version !== 1 ||
    !Array.isArray(s.workouts) ||
    !Array.isArray(s.templates) ||
    !s.migration ||
    !int(s.migration.count)
  )
    fail('Неверный формат спортивных данных');
  for (const [items, template] of [
    [s.workouts, false],
    [s.templates, true],
  ]) {
    if (new Set(items.map((w) => w?.id)).size !== items.length)
      fail('Повторяющиеся ID в спорте');
    items.forEach((w) => validateEntry(w, template));
  }
  summary(s.workouts);
  summary(s.templates);
  return s;
}
const signature = (w) => JSON.stringify(w);
function existing(s, collection, key, expected) {
  const w = s[collection].find((w) => w.id === key);
  if (!w) fail('Запись больше не существует');
  if (expected && signature(w) !== signature(expected))
    fail(
      'Запись изменилась в другой вкладке. Закройте форму и откройте её заново.',
    );
  return w;
}
export function saveEntry(
  s,
  fields,
  key,
  expected,
  template = false,
  now = Date.now(),
) {
  const collection = template ? 'templates' : 'workouts';
  const previous = key ? existing(s, collection, key, expected) : null;
  const type = previous?.legacy ? fields.type : previous?.type || fields.type;
  const date = template ? null : fields.date;
  if (!template && (!validDate(date) || date > dateKey(now)))
    fail('Укажите существующую дату не позднее сегодняшней');
  const n = (value, label, max) => {
    if (String(value ?? '').trim() === '') return null;
    if (!/^\d+$/.test(String(value)) || !int(Number(value), 1, max))
      fail(`Проверьте ${label}`);
    return Number(value);
  };
  const exercises =
    type === 'strength'
      ? (fields.exercises || []).map((e) => ({
          id: e.id || id(),
          name: text(e.name, 120, true),
          unit: e.unit,
          sets: e.sets.map((set) => ({
            value:
              n(set.value, 'повторы или секунды', 100000) ??
              fail('Заполните подход'),
            weightG: scaled(set.weight, '1000', 'вес', true),
          })),
        }))
      : [];
  const w = {
    id: previous?.id || id(),
    type,
    title: text(fields.title, 300, true),
    notes: text(fields.notes, 4000),
    date,
    distanceM:
      type === 'run'
        ? scaled(
            fields.distance,
            1000,
            'дистанцию',
            template || !!previous?.legacy,
          )
        : null,
    durationSec: duration(
      fields.duration,
      template || type !== 'run' || !!previous?.legacy,
    ),
    runKind: type === 'run' ? fields.runKind || 'easy' : null,
    avgHr: type === 'run' ? n(fields.avgHr, 'пульс', 300) : null,
    elevationM:
      type === 'run' && String(fields.elevation ?? '').trim()
        ? scaled(fields.elevation, 1, 'набор высоты')
        : null,
    feeling: template ? null : n(fields.feeling, 'самочувствие', 5),
    exercises,
    ...(previous?.legacy ? { legacy: previous.legacy } : {}),
  };
  if (
    template &&
    s.templates.some(
      (t) =>
        t.id !== key &&
        t.title.toLocaleLowerCase('ru') === w.title.toLocaleLowerCase('ru'),
    )
  )
    fail('Шаблон с таким названием уже существует');
  return validateSport({
    ...s,
    [collection]: previous
      ? s[collection].map((x) => (x.id === key ? w : x))
      : [...s[collection], w],
  });
}
export function deleteEntry(s, key, expected, template = false) {
  const collection = template ? 'templates' : 'workouts';
  existing(s, collection, key, expected);
  return validateSport({
    ...s,
    [collection]: s[collection].filter((w) => w.id !== key),
  });
}
export function draft(w, type = 'run', now = Date.now()) {
  return {
    type: w?.type || type,
    title: w?.title || kinds[type] || 'Тренировка',
    date: w ? (w.date ?? '') : dateKey(now),
    distance: w?.distanceM ? String(w.distanceM / 1000) : '',
    duration: w?.durationSec ? fmtDuration(w.durationSec) : '',
    runKind: w?.runKind || 'easy',
    avgHr: w?.avgHr ?? '',
    elevation: w?.elevationM ?? '',
    feeling: w?.feeling ?? '',
    notes: w?.notes || '',
    exercises: (w?.exercises || []).map((e) => ({
      ...e,
      sets: e.sets.map((s) => ({
        value: String(s.value),
        weight: s.weightG === null ? '' : String(s.weightG / 1000),
      })),
    })),
  };
}
export function migrateRuns(rows = []) {
  if (!Array.isArray(rows))
    fail('Старый журнал тренировок должен быть списком');
  const s = emptySport();
  s.workouts = rows.map((r, i) => {
    const raw = r && typeof r === 'object' ? r : { value: r };
    const type =
      { Бег: 'run', Силовая: 'strength', Мобильность: 'mobility' }[raw.kind] ||
      'other';
    const legacyNumber = (v, f, max) => {
      const n = Math.round(Number(String(v ?? '').replace(',', '.')) * f);
      return int(n, 1, max) ? n : null;
    };
    return {
      id: `legacy-${i}-${String(raw.id ?? '')}`,
      type,
      title: String(raw.title || raw.kind || 'Старая тренировка').slice(0, 300),
      date: validDate(raw.date) ? raw.date : null,
      distanceM: type === 'run' ? legacyNumber(raw.km, 1000, 100000000) : null,
      durationSec: legacyNumber(raw.minutes, 60, 604800),
      runKind: type === 'run' ? 'other' : null,
      avgHr: null,
      elevationM: null,
      feeling: null,
      notes: String(raw.note || '').slice(0, 4000),
      exercises: [],
      legacy: structuredClone(raw),
    };
  });
  s.migration.count = rows.length;
  return validateSport(s);
}
export function queryWorkouts(s, f = {}) {
  if (
    (f.from && !validDate(f.from)) ||
    (f.to && !validDate(f.to)) ||
    (f.from && f.to && f.from > f.to)
  )
    fail('Проверьте диапазон дат');
  const norm = (s) =>
    s.toLocaleLowerCase('ru').replaceAll('ё', 'е').replace(/\s+/g, ' ').trim();
  const words = norm(f.search || '')
    .split(' ')
    .filter(Boolean);
  return s.workouts
    .filter(
      (w) =>
        (!f.type || w.type === f.type) &&
        (!f.from || (w.date && w.date >= f.from)) &&
        (!f.to || (w.date && w.date <= f.to)) &&
        words.every((word) =>
          norm(
            [w.title, w.notes, ...w.exercises.map((e) => e.name)].join(' '),
          ).includes(word),
        ),
    )
    .sort(
      (a, b) =>
        (b.date || '').localeCompare(a.date || '') || a.id.localeCompare(b.id),
    );
}
function safeTotal(a, b) {
  const n = a + b;
  if (!Number.isSafeInteger(n)) fail('Слишком большой итог тренировки');
  return n;
}
export function summary(items) {
  const runs = items.filter((w) => w.type === 'run'),
    strengths = items.filter((w) => w.type === 'strength');
  const comparable = runs.filter((w) => w.distanceM && w.durationSec);
  return {
    distanceM: runs.reduce((a, w) => safeTotal(a, w.distanceM || 0), 0),
    runSec: runs.reduce((a, w) => safeTotal(a, w.durationSec || 0), 0),
    pace: pace(
      comparable.reduce((a, w) => safeTotal(a, w.distanceM), 0),
      comparable.reduce((a, w) => safeTotal(a, w.durationSec), 0),
    ),
    strengthCount: strengths.length,
    tonnageG: strengths.reduce(
      (sum, w) =>
        safeTotal(
          sum,
          w.exercises.reduce(
            (a, e) =>
              safeTotal(
                a,
                e.unit === 'reps'
                  ? e.sets.reduce(
                      (n, set) => safeTotal(n, set.value * (set.weightG || 0)),
                      0,
                    )
                  : 0,
              ),
            0,
          ),
        ),
      0,
    ),
  };
}
