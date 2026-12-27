import { moduleContract } from '../storage/contracts.js';
import {
  validateHabits,
  saveHabit,
  restart,
  increment,
  setCount,
  quitStats,
  repeatStats,
} from './core.js';

// Habits owns only habitTrackers in the shared app snapshot.
export const commands = {
  save: (items, { fields, id, now }) => saveHabit(items, fields, id, now),
  mark: (items, { id, delta, now }) => increment(items, id, delta, now),
  correct: (items, { id, date, count, now }) =>
    setCount(items, id, date, count, now),
  restart: (items, { id, now }) => restart(items, id, now),
  remove(items, { id }) {
    validateHabits(items);
    const next = items.filter((item) => item.id !== id);
    if (next.length === items.length) throw Error('Привычка не найдена');
    return next;
  },
};

export function intent(type, payload, now = Date.now()) {
  const input = structuredClone({ ...payload, now });
  return (items) => commands[type](items, input);
}

function stats(items, { id, now }) {
  const habit = validateHabits(items).find((item) => item.id === id);
  if (!habit) throw Error('Привычка не найдена');
  return habit.type === 'quit'
    ? quitStats(habit, now)
    : repeatStats(habit, now);
}

export function createHabits(
  repository,
  handlers = { queries: { stats }, commands },
) {
  return moduleContract(
    'habits',
    'app',
    repository,
    handlers,
    validateHabits,
    'habitTrackers',
  );
}
