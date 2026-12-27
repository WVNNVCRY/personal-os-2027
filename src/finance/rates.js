import { decimal, divideDecimal } from './divide.js';
export { divideDecimal };
// RUB per native currency unit; RUB is the analytics base.
export const DAY = 86_400_000;
export const MIN_INTERVAL = 60_000;
export const RETRY_INTERVAL = 15 * MIN_INTERVAL;
export const SOURCES = [
  {
    id: 'exchange-rate-api',
    name: 'ExchangeRate-API',
    url: 'https://open.er-api.com/v6/latest/USD',
    home: 'https://www.exchangerate-api.com',
  },
  {
    id: 'cbr-daily',
    name: 'Курсы ЦБ через CBR-XML-Daily',
    url: 'https://www.cbr-xml-daily.ru/daily_json.js',
    home: 'https://www.cbr-xml-daily.ru/',
  },
];
export function normalizeQuotes(quotes) {
  if (!quotes || typeof quotes !== 'object')
    throw Error('Нет курсов USD и EUR');
  return {
    USD: divideDecimal(quotes.USD),
    EUR: divideDecimal(quotes.EUR),
    RUB: '1',
  };
}
export function internalRates(quotes, otherRub = {}) {
  const normalized = normalizeQuotes(quotes);
  const result = {
    USD: normalized.USD,
    EUR: normalized.EUR,
    RUB: '1',
  };
  for (const [currency, value] of Object.entries(otherRub)) {
    if (
      !/^[A-Z]{3}$/.test(currency) ||
      ['USD', 'EUR', 'RUB'].includes(currency)
    )
      throw Error('Неверный код дополнительной валюты');
    result[currency] = divideDecimal(value);
  }
  return result;
}
export const rateMode = (state) =>
  state.fx?.mode === 'manual' ? 'manual' : 'auto';
function validSnapshot(snapshot) {
  try {
    normalizeQuotes(snapshot.quotesRub);
    return (
      Number.isFinite(snapshot.asOf) && Number.isFinite(snapshot.fetchedAt)
    );
  } catch {
    return false;
  }
}
export function activeQuote(state) {
  const selected =
    state.fx?.applied === 'manual' ? state.fx?.manual : state.fx?.automatic;
  if (validSnapshot(selected)) return selected;
  try {
    const rub = state.rates.RUB;
    if (state.baseCurrency === 'RUB')
      return {
        quotesRub: normalizeQuotes(state.rates),
        source: 'legacy',
        asOf: null,
        fetchedAt: null,
      };
    return {
      quotesRub: {
        USD: divideDecimal('1', rub),
        EUR: divideDecimal(state.rates.EUR, rub),
        RUB: '1',
      },
      source: 'legacy',
      asOf: null,
      fetchedAt: null,
    };
  } catch {
    return null;
  }
}
export function needsRefresh(state, now = Date.now()) {
  if (rateMode(state) !== 'auto') return false;
  if (Number(state.fx?.retryAt || 0) > now) return false;
  const cache = state.fx?.automatic;
  return (
    !validSnapshot(cache) ||
    !Number.isFinite(cache.nextUpdateAt) ||
    now >= cache.nextUpdateAt ||
    now >= cache.fetchedAt + DAY
  );
}
function applyQuote(state, snapshot, applied) {
  const rates = internalRates(snapshot.quotesRub, state.fx?.otherRub || {});
  return {
    ...state,
    rates: { ...state.rates, ...rates },
    fx: { ...state.fx, applied },
  };
}
export function setRateMode(state, mode) {
  if (!['auto', 'manual'].includes(mode))
    throw Error('Неизвестный режим курсов');
  let next = {
    ...state,
    fx: {
      ...state.fx,
      mode,
      revision: crypto.randomUUID(),
      error: '',
      retryAt: 0,
    },
  };
  const snapshot = mode === 'manual' ? next.fx.manual : next.fx.automatic;
  if (validSnapshot(snapshot))
    next = applyQuote(
      next,
      snapshot,
      mode === 'manual' ? 'manual' : 'automatic',
    );
  return next;
}
function currencyRate(value) {
  const rate = decimal(value);
  if (rate.scale > 100000000n) throw RangeError('Точность курса — до 8 знаков');
  return rate;
}

export function setManualQuotes(state, quotes, now = Date.now()) {
  currencyRate(quotes?.USD);
  currencyRate(quotes?.EUR);
  const manual = {
    quotesRub: normalizeQuotes(quotes),
    source: 'manual',
    asOf: now,
    fetchedAt: now,
  };
  return applyQuote(
    {
      ...state,
      fx: {
        ...state.fx,
        mode: 'manual',
        revision: crypto.randomUUID(),
        manual,
        error: '',
        retryAt: 0,
      },
    },
    manual,
    'manual',
  );
}
export function setOtherQuote(state, currency, rub) {
  const code = currency.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(code) || ['USD', 'EUR', 'RUB'].includes(code))
    throw Error('Введите код другой валюты, например GBP');
  const current = activeQuote(state);
  if (!current)
    throw Error('Сначала загрузите или задайте курсы USD и EUR к RUB');
  currencyRate(rub);
  const otherRub = { ...state.fx?.otherRub, [code]: divideDecimal(rub) };
  return {
    ...state,
    rates: { ...state.rates, ...internalRates(current.quotesRub, otherRub) },
    fx: { ...state.fx, otherRub, revision: crypto.randomUUID() },
  };
}
function sourceDate(value, now) {
  const time = typeof value === 'number' ? value : Date.parse(value);
  if (!Number.isFinite(time) || time > now + DAY || time < now - 7 * DAY)
    throw Error('Источник вернул неверную или слишком старую дату курсов');
  return time;
}
export function parseProvider(payload, source, now = Date.now()) {
  let quotesRub, asOf, nextUpdateAt;
  if (source === 'exchange-rate-api') {
    if (
      payload?.result !== 'success' ||
      payload.base_code !== 'USD' ||
      payload.rates?.USD !== 1
    )
      throw Error('Неверный ответ ExchangeRate-API');
    decimal(payload.rates.EUR);
    const rub = divideDecimal(payload.rates.RUB);
    quotesRub = normalizeQuotes({
      USD: rub,
      EUR: divideDecimal(rub, payload.rates.EUR),
    });
    asOf = sourceDate(payload.time_last_update_unix * 1000, now);
    nextUpdateAt = payload.time_next_update_unix * 1000;
    if (
      !Number.isFinite(nextUpdateAt) ||
      nextUpdateAt <= asOf ||
      nextUpdateAt > asOf + 2 * DAY
    )
      throw Error('Неверная дата обновления источника');
  } else if (source === 'cbr-daily') {
    decimal(payload?.Valute?.USD?.Nominal);
    decimal(payload?.Valute?.EUR?.Nominal);
    quotesRub = normalizeQuotes({
      USD: divideDecimal(
        payload?.Valute?.USD?.Value,
        payload?.Valute?.USD?.Nominal,
      ),
      EUR: divideDecimal(
        payload?.Valute?.EUR?.Value,
        payload?.Valute?.EUR?.Nominal,
      ),
    });
    asOf = sourceDate(payload.Date, now);
    nextUpdateAt = now + DAY;
  } else throw Error('Неизвестный источник курсов');
  return { quotesRub, source, asOf, fetchedAt: now, nextUpdateAt };
}
export async function fetchQuotes({
  fetcher = fetch,
  now = Date.now,
  timeoutMs = 7000,
} = {}) {
  const errors = [];
  for (const source of SOURCES) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetcher(source.url, {
        signal: controller.signal,
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) throw Error(`HTTP ${response.status}`);
      return parseProvider(await response.json(), source.id, now());
    } catch (error) {
      errors.push(
        `${source.name}: ${error.name === 'AbortError' ? 'тайм-аут' : error.message}`,
      );
    } finally {
      clearTimeout(timer);
    }
  }
  throw Error('Не удалось получить курсы. ' + errors.join('; '));
}
export function applyAutomatic(state, snapshot, requestId) {
  if (
    !requestId ||
    rateMode(state) !== 'auto' ||
    state.fx?.revision !== requestId ||
    snapshot.asOf < state.fx?.automatic?.asOf ||
    snapshot.fetchedAt < state.fx?.automatic?.fetchedAt
  )
    return state;
  if (!validSnapshot(snapshot) || !Number.isFinite(snapshot.nextUpdateAt))
    throw Error('Invalid quote');
  const automatic = {
    ...snapshot,
    quotesRub: normalizeQuotes(snapshot.quotesRub),
  };
  return applyQuote(
    {
      ...state,
      fx: {
        ...state.fx,
        revision: crypto.randomUUID(),
        automatic,
        error: '',
        retryAt:
          automatic.nextUpdateAt <= automatic.fetchedAt
            ? automatic.fetchedAt + 60 * MIN_INTERVAL
            : 0,
      },
    },
    automatic,
    'automatic',
  );
}

// q is RUB per unit. Never round an intermediate amount in RUB.
export function convertMinor(amount, from, to, rates) {
  if (!Number.isSafeInteger(amount)) throw RangeError('Invalid minor units');
  if (amount === 0 || from === to) return amount || 0;
  function quote(code) {
    if (code === 'RUB') return decimal('1');
    return currencyRate(rates?.[code]);
  }
  const a = quote(from),
    b = quote(to);
  const divisor = b.number * a.scale;
  const magnitude =
    (BigInt(Math.abs(amount)) * a.number * b.scale + divisor / 2n) / divisor;
  const result = Number(amount < 0 ? -magnitude : magnitude);
  if (!Number.isSafeInteger(result)) throw RangeError('Conversion overflow');
  return result;
}

export function currentBasis(state, now = Date.now()) {
  const snapshot = activeQuote(state);
  const rates = state.version === 2 ? snapshot?.quotesRub : state.rates;
  return {
    rates: { ...rates, RUB: '1' },
    source: snapshot?.source ?? 'legacy',
    asOf: snapshot?.asOf ?? null,
    fetchedAt: snapshot?.fetchedAt ?? null,
    stale:
      !snapshot ||
      snapshot.source === 'legacy' ||
      (snapshot.source !== 'manual' &&
        now >=
          Math.min(
            snapshot.nextUpdateAt ?? Infinity,
            snapshot.fetchedAt + DAY,
          )),
  };
}
