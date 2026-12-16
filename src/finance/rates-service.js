import { mutate, snapshot } from './store.js';
import {
  applyAutomatic,
  fetchQuotes,
  MIN_INTERVAL,
  needsRefresh,
  rateMode,
  RETRY_INTERVAL,
} from './rates.js';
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
  state = await mutate((current) => {
    if (
      rateMode(current) !== 'auto' ||
      (!force && !needsRefresh(current, time)) ||
      time - Number(current.fx?.lastAttemptAt || 0) < MIN_INTERVAL
    )
      return current;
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
  try {
    const quote = await fetchQuotes({ fetcher, now, timeoutMs });
    let updated = false;
    state = await mutate((current) => {
      if (current.fx?.revision !== revision || rateMode(current) !== 'auto')
        return current;
      updated = true;
      return applyAutomatic(current, quote, revision);
    });
    return { state, updated };
  } catch (error) {
    state = await mutate((current) =>
      current.fx?.revision !== revision || rateMode(current) !== 'auto'
        ? current
        : {
            ...current,
            fx: {
              ...current.fx,
              error: error.message,
              retryAt: now() + RETRY_INTERVAL,
            },
          },
    );
    return { state, updated: false };
  }
}
