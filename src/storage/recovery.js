import {
  lockName,
  db,
  assertActive,
  checkVersion,
  gateStartup,
} from './database.js';
import { validate } from '../finance/data.js';
import { validateSport } from '../sport/data.js';
import { validateHabits } from '../habits/data.js';

export const APP_STORAGE_KEY = 'personal-os-2027';

export function decode(raw) {
  const value = JSON.parse(raw);
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    'format' in value
  )
    throw Error('Неверный формат общих данных');
  if ('schemaVersion' in value) {
    if (value.schemaVersion !== 1 || typeof value.resetId !== 'string')
      throw Error('Неверная версия общих данных');
    checkVersion(value);
    for (const key of ['goals', 'tasks', 'habitTrackers'])
      if (!Object.hasOwn(value, key)) throw Error('Неполные общие данные');
  } else if (
    'version' in value ||
    'revision' in value ||
    'lastOperationId' in value ||
    ('resetId' in value && typeof value.resetId !== 'string') ||
    ![
      'goals',
      'tasks',
      'transactions',
      'debts',
      'runs',
      'habitTrackers',
      'theme',
      'active',
      'notes',
    ].some((k) => Object.hasOwn(value, k))
  )
    throw Error('Неизвестный формат старых данных');
  for (const key of [
    'goals',
    'tasks',
    'transactions',
    'debts',
    'runs',
    'books',
    'habits',
    'monthly',
    'habitTrackers',
  ]) {
    if (key in value && !Array.isArray(value[key]))
      throw Error('Повреждены общие данные');
  }
  validateHabits(value.habitTrackers ?? []);
  return value;
}

export function exclusive(locks, run) {
  if (!locks?.request) throw Error('Для запуска записи необходим Web Locks.');
  return locks.request(lockName, { mode: 'exclusive' }, run);
}

const getControl = () => db.meta.get('control');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function requireMatch(condition) {
  if (!condition)
    throw Error('Требуется восстановление данных. Доступ приостановлен.');
}

function transaction(mode, run) {
  return db.transaction(mode, db.meta, db.state, db.sport, db.drafts, run);
}

// Only the old key is needed for undo. Fingerprint the prepared bytes so a
// different writer with the same generation cannot be mistaken for our write.
async function digest(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('');
}

// R03 controls predate operation IDs. Later ordinary commands may replace
// each area's ID independently as soon as its revision advances.
export function checkGeneration(control, ...rows) {
  requireMatch(typeof control.resetId === 'string');
  if (
    control.lastOperationId === undefined &&
    rows.every((row) => row?.revision !== 0 || row.lastOperationId === null)
  )
    return;
  requireMatch(
    typeof control.lastOperationId === 'string' &&
      control.lastOperationId.trim(),
  );
  for (const row of rows) {
    if (row?.revision === 0)
      requireMatch(row.lastOperationId === control.lastOperationId);
  }
}

async function checkRows(control) {
  const finance = await db.state.get('main');
  const sport = await db.sport.get('main');
  if (control.phase === 'fresh') {
    requireMatch(
      !(await db.state.count()) &&
        !(await db.sport.count()) &&
        !(await db.drafts.count()),
    );
    return null;
  }
  const ready = control.phase === 'ready';
  requireMatch(
    ready ||
      (control.phase === 'upgrade' && typeof control.hasSport === 'boolean'),
  );
  checkVersion(finance);
  requireMatch(
    ready ? [3, 4].includes(finance.data.version) : finance.data.version === 3,
  );
  validate(finance.data);
  if (ready || control.hasSport) {
    checkVersion(sport);
    validateSport(sport.data);
  } else requireMatch(!(await db.sport.count()));
  if (ready) checkGeneration(control, finance, sport);
  return {
    finance: finance.revision,
    sport: sport?.revision ?? null,
    financeId: finance.lastOperationId,
    sportId: sport?.lastOperationId ?? null,
  };
}

// Caller owns personal-os-2027:data exclusively, including startup. Never
// request another lock or replay a replacement while handling a pending write.
export async function recoverLocked(storage) {
  assertActive();
  const control = await getControl();
  const pending = control?.pending;
  if (!pending) {
    requireMatch(control && pending == null);
    return;
  }
  const { checksum, ...record } = pending;
  requireMatch(record.version === 1 && checksum === (await digest(record)));
  const {
    previous,
    preparedHash,
    before,
    revisions,
    operationId,
    resetId,
    kind,
  } = record;
  requireMatch(
    same(control, { ...before, pending }) &&
      before.pending == null &&
      typeof operationId === 'string' &&
      operationId.trim() &&
      typeof resetId === 'string',
  );
  const old = previous === null ? null : decode(previous);
  requireMatch(
    (old?.resetId ?? null) === record.previousResetId &&
      record.previousResetId !== resetId,
  );
  if (kind === 'migration') {
    requireMatch(
      !old?.schemaVersion &&
        (before.phase === 'fresh' || (before.phase === 'upgrade' && old)),
    );
  } else {
    requireMatch(
      ['reset', 'replace'].includes(kind) &&
        before.phase === 'ready' &&
        old?.schemaVersion === 1 &&
        old.resetId === before.resetId &&
        resetId !== before.resetId,
    );
  }
  const raw = storage.getItem(APP_STORAGE_KEY);
  if (raw !== previous) {
    requireMatch(raw !== null && (await digest(raw)) === preparedHash);
    const prepared = decode(raw);
    requireMatch(
      prepared.resetId === resetId && prepared.lastOperationId === operationId,
    );
  }

  await transaction('rw', async () => {
    assertActive();
    requireMatch(
      same(await getControl(), control) &&
        same(await checkRows(before), revisions),
    );
    requireMatch(storage.getItem(APP_STORAGE_KEY) === raw);
    if (raw !== previous) {
      if (previous === null) storage.removeItem(APP_STORAGE_KEY);
      else storage.setItem(APP_STORAGE_KEY, previous);
    }
    requireMatch(storage.getItem(APP_STORAGE_KEY) === previous);
    await db.meta.put(before);
  });
}

async function verifyCommit(storage, serialized, control, rows, clearDrafts) {
  await transaction('r', async () => {
    assertActive();
    requireMatch(same(await getControl(), control));
    await checkRows(control);
    requireMatch(
      same(await db.state.get('main'), rows.finance) &&
        same(await db.sport.get('main'), rows.sport) &&
        (!clearDrafts || !(await db.drafts.count())) &&
        storage.getItem(APP_STORAGE_KEY) === serialized,
    );
  });
}

// The journal must be durable before setItem. The second transaction is the
// sole commit point. A failed readback after that boundary never undoes it.
export async function commitLocked(
  storage,
  before,
  previous,
  next,
  rows,
  kind,
  operationId,
) {
  const serialized = JSON.stringify(next);
  decode(serialized);
  const resetId = next.resetId;
  const clearDrafts = kind !== 'migration';
  if (clearDrafts)
    requireMatch(before.phase === 'ready' && before.resetId !== resetId);
  const revisions = await transaction('r', () => checkRows(before));
  const previousResetId =
    before.resetId ??
    (previous === null ? null : (decode(previous).resetId ?? null));
  const record = {
    version: 1,
    kind,
    operationId,
    resetId,
    previousResetId,
    before,
    previous,
    revisions,
    preparedHash: await digest(serialized),
  };
  const pending = { ...record, checksum: await digest(record) };
  const marked = { ...before, pending };
  const control = {
    id: 'control',
    phase: 'ready',
    resetId,
    lastOperationId: operationId,
    pending: null,
  };
  await transaction('rw', async () => {
    assertActive();
    requireMatch(
      before.pending == null &&
        same(await getControl(), before) &&
        same(await checkRows(before), revisions) &&
        storage.getItem(APP_STORAGE_KEY) === previous,
    );
    await db.meta.put(marked);
  });
  try {
    assertActive();
    requireMatch(storage.getItem(APP_STORAGE_KEY) === previous);
    storage.setItem(APP_STORAGE_KEY, serialized);
    await transaction('rw', async () => {
      assertActive();
      requireMatch(
        same(await getControl(), marked) &&
          same(await checkRows(before), revisions) &&
          storage.getItem(APP_STORAGE_KEY) === serialized,
      );
      if (clearDrafts) await db.drafts.clear();
      await db.state.put(rows.finance);
      await db.sport.put(rows.sport);
      await db.meta.put(control);
    });
  } catch (error) {
    try {
      await recoverLocked(storage);
    } catch (cause) {
      gateStartup(true);
      throw Error('Требуется восстановление данных. Повторите запуск.', {
        cause,
      });
    }
    throw error;
  }
  try {
    await verifyCommit(storage, serialized, control, rows, clearDrafts);
  } catch (cause) {
    gateStartup(true);
    throw Object.assign(
      Error('Результат записи требует проверки. Повторите запуск.', { cause }),
      { status: 'unknown', operationId, resetId },
    );
  }
}
