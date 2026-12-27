import { db, checkAccess, initialRevision } from './database.js';
import { empty, validate, upgradeFinance } from '../finance/data.js';
import { emptySport, validateSport } from '../sport/data.js';
import { version, matchesBase } from './contracts.js';
import {
  APP_STORAGE_KEY,
  decode,
  exclusive,
  recoverLocked,
  commitLocked,
  checkGeneration,
} from './recovery.js';

export { APP_STORAGE_KEY };
export function readResetId(raw) {
  try {
    return JSON.parse(raw || '{}')?.resetId || '';
  } catch {
    return '';
  }
}

// R04 may invoke this entry directly inside its exclusive section. The caller
// publishes the returned version only after releasing the lock.
export function replaceLocked(command) {
  return performReplacement(command, false);
}

async function performReplacement(
  { app, finance, sport, base, operationId, kind, storage },
  useCurrentBase,
) {
  const marker = await db.meta.get('control');
  if (marker?.pending != null) {
    await recoverLocked(storage);
    throw Error('Выполнено восстановление. Повторите проверку данных.');
  }
  const previous = storage.getItem(APP_STORAGE_KEY);
  const old = decode(previous);
  const control = await db.transaction(
    'r',
    db.meta,
    db.state,
    db.sport,
    async () => {
      const current = await checkAccess();
      if (
        current.phase !== 'ready' ||
        !old.schemaVersion ||
        current.resetId !== old.resetId
      )
        throw Error('Поколение данных не совпадает');
      checkGeneration(current, old);
      const actual = version(old.resetId, {
        app: old.revision,
        finance: (await db.state.get('main')).revision,
        sport: (await db.sport.get('main')).revision,
      });
      if (
        (!base && !useCurrentBase) ||
        (base && !matchesBase(actual, version(base.resetId, base.revisions)))
      )
        throw Object.assign(
          Error('Данные изменились. Подтвердите замену заново.'),
          { status: 'conflict', version: actual, operationId },
        );
      return current;
    },
  );
  if (
    !['reset', 'replace'].includes(kind) ||
    typeof operationId !== 'string' ||
    !operationId.trim() ||
    operationId === control.lastOperationId
  )
    throw Error('Неверная операция замены');
  const next = {
    ...app,
    schemaVersion: 1,
    resetId: crypto.randomUUID(),
    ...initialRevision,
    lastOperationId: operationId,
  };
  const row = (data) => ({
    id: 'main',
    ...initialRevision,
    lastOperationId: operationId,
    data,
  });
  const rows =
    kind === 'reset'
      ? { finance: row(empty()), sport: row(emptySport()) }
      : {
          finance: row(validate(upgradeFinance(finance))),
          sport: row(validateSport(sport)),
        };
  await commitLocked(storage, control, previous, next, rows, kind, operationId);
  return {
    app: next,
    finance: rows.finance.data,
    sport: rows.sport.data,
    operationId,
    version: version(next.resetId, { app: 0, finance: 0, sport: 0 }),
  };
}

// Compatibility for the existing screens until R04/R24 supply a confirmed base.
async function replace(
  kind,
  replacement,
  finance,
  sport,
  storage,
  {
    locks = globalThis.navigator?.locks,
    base,
    operationId = crypto.randomUUID(),
    invalidate,
  } = {},
) {
  const [app, financeCopy, sportCopy, confirmed] = structuredClone([
    replacement,
    finance,
    sport,
    base,
  ]);
  const result = await exclusive(locks, async () => {
    const local = storage ?? globalThis.localStorage;
    return performReplacement(
      {
        kind,
        app,
        finance: financeCopy,
        sport: sportCopy,
        storage: local,
        base: confirmed,
        operationId,
      },
      base === undefined,
    );
  });
  // Legacy callers render this object after awaiting the financial snapshot.
  Object.assign(replacement, result.app);
  invalidate?.(result.version);
  return result.finance;
}

export function restoreLocalData(
  replacement,
  finance,
  sport,
  storage,
  options,
) {
  return replace('replace', replacement, finance, sport, storage, options);
}

export function resetLocalData(replacement, storage, options) {
  return replace('reset', replacement, null, null, storage, options);
}
