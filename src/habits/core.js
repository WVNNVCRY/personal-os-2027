import { dateKey, dayNumber } from '../calendar.js';
export { dateKey, dayNumber };
export const dayKey = (number) =>
  new Date(number * 86400000).toISOString().slice(0, 10);
export function localInput(value = Date.now()) {
  const d = new Date(value);
  return `${dateKey(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}
export function startInstant(value, now) {
  const n = new Date(value).getTime();
  if (
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(value) ||
    !Number.isFinite(n) ||
    !localInput(n).startsWith(value) ||
    n > now
  )
    throw Error('Укажите существующие дату и время не позднее текущего');
  dayNumber(value.slice(0, 10));
  return new Date(n).toISOString();
}
function integer(value, minimum = 0) {
  if (
    !/^\d+$/.test(String(value)) ||
    !Number.isSafeInteger(Number(value)) ||
    Number(value) < minimum ||
    Number(value) > 1000000
  )
    throw Error('Укажите целое число от ' + minimum + ' до 1000000');
  return Number(value);
}
function validInstant(value) {
  return (
    typeof value === 'string' &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString() === value
  );
}
// v1.target remains the baseline even before the earliest recorded fact.
export function targetOn(h, date) {
  dayNumber(date);
  if (h.type !== 'repeat') throw Error('Дневная цель только для повторений');
  if (h.version === 1) return h.target;
  if (h.version !== 2 || !h.targetHistory?.length)
    throw Error('Нет истории целей');
  return (
    h.targetHistory.findLast((change) => change.from <= date)?.target ??
    h.target
  );
}

function validateHistory(h) {
  if (h.version === 1) {
    if ('targetHistory' in h) throw Error('Неверная версия истории целей');
    return;
  }
  if (!Array.isArray(h.targetHistory) || !h.targetHistory.length)
    throw Error('Нет истории целей');
  let previous = '';
  for (const change of h.targetHistory) {
    if (
      typeof change?.from !== 'string' ||
      change.from <= previous ||
      typeof change.target !== 'number'
    )
      throw Error('Неверная история целей');
    dayNumber(change.from);
    integer(change.target, 1);
    previous = change.from;
  }
}

export function validateHabits(items) {
  if (
    !Array.isArray(items) ||
    new Set(items.map((h) => h?.id)).size !== items.length
  )
    throw Error('Неверный список привычек');
  for (const h of items) {
    if (
      !h ||
      typeof h.id !== 'string' ||
      !h.id ||
      !(h.version === 1 || (h.version === 2 && h.type === 'repeat')) ||
      !['repeat', 'quit'].includes(h.type) ||
      typeof h.name !== 'string' ||
      !h.name.trim() ||
      h.name.length > 80 ||
      typeof h.note !== 'string' ||
      h.note.length > 2000
    )
      throw Error('Некорректная привычка');
    if (h.type === 'repeat') {
      if (typeof h.target !== 'number') throw Error('Неверная дневная цель');
      integer(h.target, 1);
      validateHistory(h);
      if (!h.logs || Array.isArray(h.logs) || typeof h.logs !== 'object')
        throw Error('Неверные отметки привычки');
      for (const [date, count] of Object.entries(h.logs)) {
        dayNumber(date);
        if (typeof count !== 'number') throw Error('Неверное число выполнений');
        integer(count, 1);
      }
    } else {
      if (!validInstant(h.startedAt) || !Array.isArray(h.attempts))
        throw Error('Неверное начало таймера');
      let previousEnd = -Infinity;
      for (const attempt of h.attempts) {
        const start = Date.parse(attempt.start),
          end = Date.parse(attempt.end);
        if (
          !validInstant(attempt.start) ||
          !validInstant(attempt.end) ||
          start < previousEnd ||
          end < start ||
          end > Date.parse(h.startedAt)
        )
          throw Error('Периоды таймера пересекаются');
        previousEnd = end;
      }
    }
  }
  return items;
}
export function saveHabit(items, fields, habitId, now = Date.now()) {
  validateHabits(items);
  const old = items.find((h) => h.id === habitId);
  if (habitId && !old) throw Error('Привычка не найдена');
  if (old && old.type !== fields.type)
    throw Error('Для другого режима создайте новую привычку');
  const h = {
    ...old,
    id: old?.id || crypto.randomUUID(),
    version: old?.version ?? 1,
    type: fields.type,
    name: String(fields.name || '').trim(),
    note: String(fields.note || '').trim(),
  };
  if (h.type === 'repeat') {
    const target = integer(fields.target, 1);
    if (!old) h.target = target;
    else {
      const from = dayKey(dayNumber(dateKey(now)) + 1);
      if (target !== targetOn(old, from)) {
        // Replace only the pending change for this day, including after travel.
        h.version = 2;
        h.targetHistory = [
          ...(old.targetHistory ?? []).filter((change) => change.from !== from),
          { from, target },
        ].sort((a, b) => a.from.localeCompare(b.from));
      }
    }
    h.logs = old?.logs || {};
  } else {
    h.startedAt =
      old &&
      (fields.start === undefined || fields.start === localInput(old.startedAt))
        ? old.startedAt
        : startInstant(fields.start, now);
    h.attempts = old?.attempts || [];
  }
  return validateHabits(
    old ? items.map((item) => (item.id === h.id ? h : item)) : [...items, h],
  );
}
export function setCount(items, id, date, count, now = Date.now()) {
  validateHabits(items);
  if (typeof date !== 'string') throw Error('Проверьте дату');
  dayNumber(date);
  if (date > dateKey(now)) throw Error('Будущие дни отмечать нельзя');
  const h = items.find((h) => h.id === id);
  if (!h || h.type !== 'repeat') throw Error('Привычка с отметками не найдена');
  const logs = { ...h.logs },
    n = integer(count);
  if (n) logs[date] = n;
  else delete logs[date];
  return validateHabits(
    items.map((item) => (item.id === id ? { ...h, logs } : item)),
  );
}
export function increment(items, id, delta, now = Date.now()) {
  const h = items.find((h) => h.id === id);
  if (h?.type !== 'repeat' || ![1, -1].includes(delta))
    throw Error('Проверьте отметку');
  return setCount(
    items,
    id,
    dateKey(now),
    Math.max(0, (h.logs?.[dateKey(now)] || 0) + delta),
    now,
  );
}
export function repeatStats(h, now = Date.now()) {
  const today = dateKey(now),
    days = Object.entries(h.logs).filter(([date]) => date <= today),
    completed = days
      .filter(([date, count]) => count >= targetOn(h, date))
      .map(([date]) => dayNumber(date))
      .sort((a, b) => a - b);
  let best = 0,
    run = 0,
    previous = -Infinity;
  for (const day of completed) {
    run = day === previous + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  let current = 0,
    cursor = dayNumber(today);
  const done = new Set(completed);
  if (!done.has(cursor)) cursor--;
  while (done.has(cursor--)) current++;
  return {
    today: h.logs[today] || 0,
    total: days.reduce((sum, [, count]) => sum + count, 0),
    completed: completed.length,
    current,
    best,
  };
}
export function elapsed(start, now = Date.now()) {
  const seconds = Math.max(0, Math.floor((now - Date.parse(start)) / 1000));
  return {
    days: Math.floor(seconds / 86400),
    hours: Math.floor(seconds / 3600) % 24,
    minutes: Math.floor(seconds / 60) % 60,
    seconds: seconds % 60,
    total: seconds,
  };
}
export function quitStats(h, now = Date.now()) {
  const current = elapsed(h.startedAt, now);
  const best = h.attempts.reduce(
    (value, attempt) =>
      Math.max(value, elapsed(attempt.start, Date.parse(attempt.end)).total),
    current.total,
  );
  return {
    ...current,
    clockError: now < Date.parse(h.startedAt),
    bestDays: Math.floor(best / 86400),
  };
}
export function restart(items, id, now = Date.now()) {
  const h = items.find((h) => h.id === id);
  if (!h || h.type !== 'quit' || now < Date.parse(h.startedAt))
    throw Error('Проверьте время начала');
  const end = new Date(now).toISOString();
  return validateHabits(
    items.map((item) =>
      item.id === id
        ? {
            ...h,
            startedAt: end,
            attempts: [...h.attempts, { start: h.startedAt, end }],
          }
        : item,
    ),
  );
}
