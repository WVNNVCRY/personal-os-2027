import { mutate, snapshot } from './store.js';
import {
  applyAutomatic,
  fetchQuotes,
  MIN_INTERVAL,
  needsRefresh,
  rateMode,
  RETRY_INTERVAL,
} from './rates.js';
// The current adapter writes even when change returns its input.
// Abort an obsolete claim/result before put, then read the live snapshot.
class Superseded extends Error {}
async function changeRates(change) {
  try {
    return await mutate((current) => {
      const next = change(current);
      if (next === current) throw new Superseded();
      return next;
    });
  } catch (error) {
    if (error instanceof Superseded) return snapshot();
    throw error;
  }
}
let inFlight;
export function refreshRates(options = {}) {
  if (inFlight) return inFlight;
  inFlight = run(options).finally(() => {
    inFlight = null;
  });
  return inFlight;
}
async function run({
  force = false,
  online = typeof navigator === 'undefined' || navigator.onLine !== false,
  now = Date.now,
  fetcher,
  timeoutMs,
} = {}) {
  let state = await snapshot();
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
  state = await changeRates((current) => {
    if (
      rateMode(current) !== 'auto' ||
      (!force && !needsRefresh(current, time)) ||
      time - Number(current.fx?.lastAttemptAt || 0) < MIN_INTERVAL
    )
      return current;
    if (current.fx?.revision !== state.fx?.revision) return current;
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
  });
  if (!claimed) return { state, updated: false };
  let quote;
  try {
    quote = await fetchQuotes({ fetcher, now, timeoutMs });
  } catch (error) {
    state = await changeRates((current) =>
      current.fx?.revision !== revision || rateMode(current) !== 'auto'
        ? current
        : {
            ...current,
            fx: {
              ...current.fx,
              revision: crypto.randomUUID(),
              error: error.message,
              retryAt: now() + RETRY_INTERVAL,
            },
          },
    );
    return { state, updated: false };
  }
  let updated = false;
  state = await changeRates((current) => {
    if (current.fx?.revision !== revision || rateMode(current) !== 'auto')
      return current;
    const next = applyAutomatic(current, quote, revision);
    updated = next !== current;
    return next;
  });
  return { state, updated };
}
