import { writeRate, snapshot, generationOf } from './store.js';
import {
  applyAutomatic,
  fetchQuotes,
  MIN_INTERVAL,
  needsRefresh,
  rateMode,
  RETRY_INTERVAL,
} from './rates.js';
// Coalesce callers for one profile. A queued task from a prior generation
// cannot supply the result for a new one, or clear a newer task on completion.
let inFlight;
export function refreshRates(options = {}) {
  const generation = options.source && generationOf(options.source);
  if (inFlight && inFlight.generation === generation) return inFlight.promise;
  const task = { generation };
  task.promise = run(options).finally(() => {
    if (inFlight === task) inFlight = null;
  });
  inFlight = task;
  return task.promise;
}
async function run({
  source,
  force = false,
  online = typeof navigator === 'undefined' || navigator.onLine !== false,
  now = Date.now,
  fetcher,
  timeoutMs,
} = {}) {
  let state = source ?? (await snapshot());
  if (!state || rateMode(state) === 'manual' || !online)
    return { state, updated: false };
  const time = now();
  if (
    (!force && !needsRefresh(state, time)) ||
    time - Number(state.fx?.lastAttemptAt || 0) < MIN_INTERVAL
  )
    return { state, updated: false };
  const revision = crypto.randomUUID();
  let claimed = false;
  // The caller's snapshot predates any wait for a lock. Check the original
  // generation and request token inside the same transaction as the first put.
  const token = state.fx?.revision;
  state = await writeRate(
    state,
    (current) =>
      current.fx?.revision === token &&
      rateMode(current) === 'auto' &&
      (force || needsRefresh(current, time)) &&
      time - Number(current.fx?.lastAttemptAt || 0) >= MIN_INTERVAL,
    (current) => {
      claimed = true;
      return {
        ...current,
        fx: {
          ...current.fx,
          mode: 'auto',
          revision,
          lastAttemptAt: time,
          retryAt: time + RETRY_INTERVAL,
        },
      };
    },
  );
  if (!claimed) return { state, updated: false };
  const valid = (current) =>
    current.fx?.revision === revision && rateMode(current) === 'auto';
  let quote;
  try {
    quote = await fetchQuotes({ fetcher, now, timeoutMs });
  } catch (error) {
    state = await writeRate(state, valid, (current) => ({
      ...current,
      fx: {
        ...current.fx,
        revision: crypto.randomUUID(),
        error: error.message,
        retryAt: now() + RETRY_INTERVAL,
      },
    }));
    return { state, updated: false };
  }
  let updated = false;
  state = await writeRate(
    state,
    (current) =>
      valid(current) &&
      quote.asOf >= (current.fx?.automatic?.asOf ?? -Infinity) &&
      quote.fetchedAt >= (current.fx?.automatic?.fetchedAt ?? -Infinity),
    (current) => {
      const result = applyAutomatic(current, quote, revision);
      updated = true;
      return result;
    },
  );
  return { state, updated };
}
