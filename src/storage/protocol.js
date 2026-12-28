import { liveQuery } from 'dexie';
import { validate } from '../finance/data.js';
import { validateSport } from '../sport/data.js';
import {
  db,
  checkAccess,
  checkVersion,
  getPlatform,
  lockName,
  assertActive,
} from './database.js';
import { version, matchesBase } from './contracts.js';
import { APP_STORAGE_KEY } from './reset.js';
import { decode } from './recovery.js';

const tableFor = (area) =>
  area === 'finance' ? db.state : area === 'sport' ? db.sport : undefined;
const bases = new WeakMap();
export const baseOf = (data) => bases.get(data);
const listeners = new Map();
export function publish(area) {
  for (const fn of listeners.get(area) ?? []) {
    try {
      fn();
    } catch {
      /* A listener cannot roll back a commit. */
    }
  }
}
function attach(data, current) {
  if (data && typeof data === 'object') bases.set(data, current);
}

// Returning a sentinel closes the Dexie transaction before any recovery work.
const pending = Symbol('pending');

function exclusive(run) {
  const { locks } = getPlatform();
  if (!locks?.request) throw Error('Запись недоступна без Web Locks.');
  return locks.request(lockName, { mode: 'exclusive' }, () => {
    assertActive();
    return run();
  });
}

// The transaction which observed pending has ended. The caller owns exclusive.
// R05 performs recovery here. Never retry a command prepared before recovery.
async function recheck() {
  const control = await db.meta.get('control');
  if (control?.pending != null) await getPlatform().recover?.(control.pending);
  throw Error('Требуется повторная проверка данных.');
}

async function guarded(mode, run, write = false) {
  const { locks } = getPlatform();
  if (!locks?.request) {
    if (write || mode === 'exclusive')
      throw Error('Запись недоступна без Web Locks.');
    const result = await run();
    if (result === pending) throw Error('Требуется восстановление');
    return result;
  }
  if (mode === 'exclusive')
    return exclusive(async () => {
      const result = await run();
      return result === pending ? recheck() : result;
    });
  const result = await locks.request(lockName, { mode }, run);
  // The shared callback must return before we enqueue an exclusive request.
  return result === pending ? exclusive(recheck) : result;
}

async function lockedBase() {
  const control = await checkAccess({ allowPending: true });
  if (control.pending != null) return pending;
  if (control.phase !== 'ready') throw Error('Запуск не завершён');
  return version(control.resetId, {
    finance: (await db.state.get('main')).revision,
    sport: (await db.sport.get('main')).revision,
    app: appRow(control.resetId).revision,
  });
}

// Maintenance supplies its journal callback. The transaction has finished,
// but the same exclusive lock stays held through the last compensation step.
export function maintain(base, run) {
  return guarded('exclusive', async () => {
    const current = await db.transaction(
      'r',
      db.meta,
      db.state,
      db.sport,
      lockedBase,
    );
    if (current === pending) return pending;
    if (
      !base ||
      !matchesBase(version(base.resetId, base.revisions), current) ||
      !matchesBase(current, base)
    )
      throw Error(conflict);
    return run(current);
  });
}

function storageError(cause) {
  // Dexie wraps errors named SyntaxError and SecurityError. Preserve both
  // the affected store and the original DOM name across its transaction.
  return Object.assign(
    new Error(cause?.message || 'Общее хранилище недоступно', { cause }),
    {
      name: 'AppStorageError',
      storage: 'app',
      code: cause?.name ?? 'storage_failure',
    },
  );
}
function appRow(resetId) {
  let app;
  try {
    app = decode(getPlatform().storage.getItem(APP_STORAGE_KEY));
  } catch (error) {
    throw storageError(error);
  }
  if (app.schemaVersion !== 1 || app.resetId !== resetId)
    throw Error('Поколение данных изменилось');
  return app;
}
const conflict =
  'Версия записи изменилась в другой вкладке. Проверьте изменения и подтвердите повторно.';
function decide(area, command, current, row) {
  const { operationId, base } = command;
  if (base.resetId !== current.resetId)
    return { status: 'conflict', version: current, code: 'stale_generation' };
  if (operationId && row.lastOperationId === operationId) {
    if (row.revision !== base.revisions[area] + 1)
      return { status: 'conflict', version: current, code: 'operation_reuse' };
    return { status: 'committed', version: current, replayed: true };
  }
  if (!matchesBase(base, current))
    return { status: 'conflict', version: current, code: 'stale_base' };
  if (!Number.isSafeInteger(row.revision + 1))
    throw Error('Исчерпана версия записи');
}
function changeData(change, data, area) {
  try {
    const next = change(structuredClone(data));
    if (!next || next.then || !Object.hasOwn(next, 'data') || next.data?.then)
      return { status: 'invalid', code: next?.code ?? 'invalid_data' };
    if (area === 'finance') validate(next.data);
    if (area === 'sport') validateSport(next.data);
    if (
      area === 'app' &&
      (next.data?.schemaVersion !== 1 || next.data.resetId !== data.resetId)
    )
      return { status: 'invalid', code: 'invalid_envelope' };
    return next;
  } catch (error) {
    return { status: 'invalid', code: 'invalid_data', error };
  }
}

async function transaction(
  area,
  command,
  change,
  derive = false,
  progress = {},
  locked = false,
) {
  const table = tableFor(area);
  const app = area === 'app';
  if (!table && !app) throw Error('Неизвестная область');
  const dependencies = Object.keys(command?.base?.revisions ?? {});
  const multiple = dependencies.length > 1;
  const consistent = multiple || (app && !!getPlatform().locks?.request);
  const mode = consistent ? 'exclusive' : 'shared';
  const schedule = locked ? (_, run) => run() : guarded;
  return schedule(
    mode,
    () =>
      db.transaction(
        command && !app ? 'rw' : 'r',
        db.meta,
        db.state,
        db.sport,
        async () => {
          const control = await checkAccess({ allowPending: true });
          if (control.pending != null) return pending;
          if (control.phase !== 'ready') throw Error('Запуск не завершён');
          const resetId = control.resetId;
          if (typeof resetId !== 'string') throw Error('Повреждено поколение');
          const revisions = {};
          for (const key of dependencies) {
            if (key !== area)
              revisions[key] =
                key === 'app'
                  ? appRow(resetId).revision
                  : (await tableFor(key).get('main')).revision;
          }
          // After this point an app command is entirely synchronous through setItem.
          const row = app ? appRow(resetId) : await table.get('main');
          checkVersion(row);
          revisions[area] = row.revision;
          const current = version(resetId, revisions);
          const data = app ? row : row.data;
          if (!command && app && !getPlatform().locks?.request) {
            if (JSON.stringify(appRow(resetId)) !== JSON.stringify(row))
              throw Error('Данные изменились во время чтения');
          }
          if (!command)
            return { data, version: current, operationId: row.lastOperationId };
          if (
            derive &&
            command.generation !== undefined &&
            command.generation !== resetId
          )
            return {
              status: 'conflict',
              version: current,
              data,
              code: 'expired',
            };
          const decision = decide(
            area,
            derive ? { ...command, base: current } : command,
            current,
            row,
          );
          if (decision) {
            if (decision.replayed) progress.saved = { ...decision, data };
            return { ...decision, data };
          }
          const next = changeData(change, data, area);
          if (next.status) return next;
          progress.attempted = true;
          progress.base = current;
          progress.operationId = command.operationId;
          const revision = row.revision + 1;
          const stamp = { revision, lastOperationId: command.operationId };
          const result = {
            status: 'committed',
            version: version(resetId, { ...revisions, [area]: revision }),
            data: next.data,
          };
          assertActive();
          if (app) {
            const serialized = JSON.stringify({ ...next.data, ...stamp });
            result.data = decode(serialized);
            if (
              result.data.schemaVersion !== 1 ||
              result.data.resetId !== resetId
            )
              throw Error('Неверная версия');
            try {
              getPlatform().storage.setItem(APP_STORAGE_KEY, serialized);
            } catch (error) {
              progress.aborted = true;
              throw storageError(error);
            }
            progress.saved = result;
          } else {
            try {
              await table.put({ ...row, ...stamp, data: next.data });
            } catch (error) {
              progress.aborted = true;
              throw error;
            }
          }
          return result;
        },
      ),
    !!command,
  );
}

export async function read(area) {
  const result = await transaction(area);
  attach(result.data, result.version);
  return result;
}
export async function execute(area, command, change) {
  const result = await commit(area, command, change, false);
  return { ...result, operationId: command?.operationId, scope: area };
}
async function commit(area, command, change, derive, locked = false) {
  const progress = {};
  let request, result;
  try {
    request = structuredClone(command);
    if (
      !request ||
      typeof request.operationId !== 'string' ||
      !request.operationId.trim()
    )
      return { status: 'invalid', code: 'invalid_command' };
    if (!derive) {
      const base = version(request.base?.resetId, request.base?.revisions);
      if (!Object.hasOwn(base.revisions, area))
        return { status: 'invalid', code: 'missing_base' };
    }
  } catch {
    return { status: 'invalid', code: 'invalid_command' };
  }
  try {
    result = await transaction(area, request, change, derive, progress, locked);
  } catch (error) {
    // setItem returning is final even if the read-only Dexie transaction later fails.
    if (progress.saved) result = progress.saved;
    else if (progress.attempted && !progress.aborted) {
      if (locked) return { status: 'unknown', code: 'unconfirmed' };
      try {
        const latest = await read(area);
        if (
          latest.version.resetId === progress.base.resetId &&
          latest.version.revisions[area] ===
            progress.base.revisions[area] + 1 &&
          progress.operationId === latest.operationId
        ) {
          result = { ...latest, status: 'committed' };
        } else if (!matchesBase(progress.base, latest.version)) {
          return {
            status: 'conflict',
            code: 'unconfirmed',
            version: latest.version,
            data: latest.data,
          };
        }
      } catch {
        return { status: 'unknown', code: 'unconfirmed' };
      }
    }
    if (!result)
      return {
        status: 'failed',
        storage: error?.storage,
        error,
        code:
          error?.storage === 'app'
            ? error.code
            : (error?.name ?? 'storage_failure'),
      };
  }
  attach(result.data, result.version);
  if (result.status === 'committed' && !result.replayed) publish(area);
  return result;
}
export function unwrap(result) {
  if (result.status === 'committed') return result.data;
  let message = 'Не удалось сохранить данные';
  if (result.status === 'conflict') message = conflict;
  if (result.code === 'stale_generation')
    message = 'Набор данных заменён. Ввод относится к предыдущему набору.';
  if (result.code === 'unconfirmed' || result.status === 'unknown')
    message = 'Результат не подтверждён. Проверьте данные перед повтором.';
  const error = new Error(result.error?.message || message, {
    cause: result.error,
  });
  throw Object.assign(error, {
    storage: result.storage,
    operationId: result.operationId,
    status: result.status,
    code: result.code,
    version: result.version,
    current: result.data,
  });
}

export function subscribe(area, _query, listener, onError = () => {}) {
  let active = true,
    sequence = 0;
  const refresh = async () => {
    const id = ++sequence;
    const current = () => active && id === sequence;
    try {
      const result = await read(area);
      if (!current()) return;
      try {
        listener(result.version, result.data);
      } catch (error) {
        onError(error);
        if (!current()) return;
        const fresh = await read(area);
        if (current()) await listener(fresh.version, fresh.data);
      }
    } catch (error) {
      if (current()) onError(error);
    }
  };
  if (!listeners.has(area)) listeners.set(area, new Set());
  listeners.get(area).add(refresh);
  const visible = () => {
    if (!globalThis.document?.hidden) refresh();
  };
  globalThis.document?.addEventListener('visibilitychange', visible);
  const storage = (e) => {
    if (e.key === APP_STORAGE_KEY || e.key === null) refresh();
  };
  globalThis.addEventListener?.('storage', storage);
  globalThis.addEventListener?.('focus', refresh);
  globalThis.addEventListener?.('pageshow', refresh);
  // The query is just an invalidation signal. Only the guarded reread supplies data.
  const sub = liveQuery(async () => {
    const control = await db.meta.get('control');
    if (control?.pending != null) return [control.resetId, control.pending];
    const table = tableFor(area);
    const row = table ? await table.get('main') : null;
    return [control?.resetId, control?.pending != null, row?.revision];
  }).subscribe({ next: refresh, error: onError });
  return () => {
    active = false;
    sub.unsubscribe();
    listeners.get(area).delete(refresh);
    globalThis.document?.removeEventListener('visibilitychange', visible);
    globalThis.removeEventListener?.('storage', storage);
    globalThis.removeEventListener?.('focus', refresh);
    globalThis.removeEventListener?.('pageshow', refresh);
  };
}
export const repository = { read, subscribe, execute };

// Form mutations always pass their rendered snapshot. Only synchronous
// intentions without captured input may derive a base inside the transaction.
export function createWriter(area, normalize = (data) => data) {
  return async (fn, source, options = {}) => {
    const base = source ? baseOf(source) : undefined;
    if (source !== undefined && !base) throw Error('Отсутствует версия формы');
    const operationId = options.operationId ?? crypto.randomUUID();
    const result = await commit(
      area,
      { base, generation: options.generation, operationId },
      (data) => {
        if (options.guard && !options.guard(data)) return { code: 'expired' };
        return { data: normalize(fn(data)) };
      },
      source === undefined,
    );
    return unwrap({ ...result, operationId });
  };
}

export function readBundle() {
  return guarded('exclusive', () =>
    db.transaction('r', db.meta, db.state, db.sport, async () => {
      const control = await checkAccess({ allowPending: true });
      if (control.pending != null) return pending;
      if (control.phase !== 'ready') throw Error('Запуск не завершён');
      return {
        app: appRow(control.resetId),
        finance: (await db.state.get('main')).data,
        sport: (await db.sport.get('main')).data,
      };
    }),
  );
}

// R06 owns exclusive across separate draft and domain transactions. Never
// request another lock while checking a lost reply or recovering pending.
export function withDraftLock(run) {
  return guarded('exclusive', async () => {
    const control = await checkAccess({ allowPending: true });
    if (control.pending != null) return pending;
    if (control.phase !== 'ready') throw Error('Запуск не завершён');
    let active = true;
    const inspect = async (area, { base, operationId }) => {
      if (!active) throw Error('Секция завершена');
      const revisions = {};
      let target;
      for (const key of Object.keys(base.revisions)) {
        const row =
          key === 'app'
            ? appRow(control.resetId)
            : await tableFor(key).get('main');
        checkVersion(row);
        revisions[key] = row.revision;
        if (key === area) target = row;
      }
      const current = version(control.resetId, revisions);
      return decide(area, { base, operationId }, current, target)?.status;
    };
    let dispatched = false;
    const executeLocked = async (area, command, change) => {
      if (!active || dispatched) throw Error('Секция завершена');
      dispatched = true;
      return commit(area, command, change, false, true);
    };
    try {
      return await run({
        resetId: control.resetId,
        inspect,
        execute: executeLocked,
      });
    } finally {
      active = false;
    }
  });
}
