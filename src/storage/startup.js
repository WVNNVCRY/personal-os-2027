import {
  db,
  gateStartup,
  assertActive,
  initialRevision,
  checkVersion,
} from './database.js';
import {
  APP_STORAGE_KEY,
  decode,
  exclusive,
  recoverLocked,
  commitLocked,
  checkGeneration,
} from './recovery.js';
import { migrate, validate } from '../finance/data.js';
import { migrateRuns, validateSport } from '../sport/data.js';

// Entry for a coordinator that already owns the exclusive Web Lock.
async function startupLocked(storage, initial, recover, readOnly = false) {
  assertActive();
  await db.open();
  assertActive();
  let control = await db.meta.get('control');
  if (readOnly && (control?.phase !== 'ready' || control.pending != null))
    throw Error('Без Web Locks доступно только стабильное чтение.');
  if (!control) throw Error('Отсутствует контрольная запись');
  if (control.pending != null) {
    await recover?.(control.pending);
    await recoverLocked(storage);
    control = await db.meta.get('control');
  }
  const raw = storage.getItem(APP_STORAGE_KEY);
  const app = raw === null ? null : decode(raw);
  const fresh = control.phase === 'fresh';
  if (control.phase === 'upgrade' && typeof control.hasSport !== 'boolean')
    throw Error('Повреждён маркер переноса');
  if (control.phase === 'ready') {
    if (!app?.schemaVersion || control.resetId !== app.resetId)
      throw Error('Поколение данных не совпадает');
  } else if (
    !(fresh || (control.phase === 'upgrade' && app)) ||
    app?.schemaVersion
  ) {
    throw Error('Неполный набор данных');
  }
  const next = app?.schemaVersion
    ? app
    : {
        ...initial,
        ...app,
        schemaVersion: 1,
        resetId: crypto.randomUUID(),
        ...initialRevision,
        lastOperationId: crypto.randomUUID(),
      };
  decode(JSON.stringify(next));
  const ready = control.phase === 'ready';
  const rows = {};
  await db.transaction(
    'r',
    db.meta,
    db.state,
    db.sport,
    db.drafts,
    async () => {
      assertActive();
      const current = await db.meta.get('control');
      if (
        current?.phase !== control.phase ||
        current.pending != null ||
        current.resetId !== control.resetId
      )
        throw Error('Состояние запуска изменилось');
      const finance = await db.state.get('main');
      const sport = await db.sport.get('main');
      if (
        fresh &&
        ((await db.state.count()) ||
          (await db.sport.count()) ||
          (await db.drafts.count()))
      )
        throw Error('Обнаружены существующие записи');
      if (ready) checkGeneration(control, app, finance, sport);
      if (finance || !fresh) {
        checkVersion(finance);
        validate(finance.data);
        if (
          ![3, 4].includes(finance.data.version) ||
          (!ready && finance.data.version !== 3)
        )
          throw Error('Неверная версия миграции');
      } else
        rows.finance = {
          id: 'main',
          ...initialRevision,
          data: validate(migrate(next)),
        };
      if (sport || ready || control.hasSport) {
        checkVersion(sport);
        validateSport(sport.data);
      } else
        rows.sport = {
          id: 'main',
          ...initialRevision,
          data: validateSport(migrateRuns(next.runs)),
        };
      rows.finance ??= finance;
      rows.sport ??= sport;
      if (!ready && !control.hasSport && !fresh && sport)
        throw Error('Неожиданная спортивная запись');
    },
  );
  if (!ready) {
    for (const row of [rows.finance, rows.sport])
      row.lastOperationId = next.lastOperationId;
    await commitLocked(
      storage,
      control,
      raw,
      next,
      rows,
      'migration',
      next.lastOperationId,
    );
  }
  assertActive();

  return next;
}

export async function startup({
  initial,
  storage,
  locks = globalThis.navigator?.locks,
  recover,
}) {
  gateStartup(true);
  if (!locks?.request) {
    // Opening a fresh or outdated Dexie schema would itself be a write.
    const known = await globalThis.indexedDB.databases?.();
    if (
      !known?.some(
        (item) => item.name === db.name && item.version === db.verno * 10,
      )
    )
      throw Error('Для запуска записи необходим Web Locks.');
    const local = storage ?? globalThis.localStorage;
    gateStartup(true, { locks: null, storage: local });
    const before = local.getItem(APP_STORAGE_KEY);
    const app = await startupLocked(local, initial, undefined, true);
    if (local.getItem(APP_STORAGE_KEY) !== before)
      throw Error('Данные изменились во время чтения');
    assertActive();
    gateStartup(false, { locks: null, storage: local });
    return app;
  }
  return exclusive(locks, async () => {
    const local = storage ?? globalThis.localStorage;
    const result = await startupLocked(local, initial, recover);
    assertActive();
    gateStartup(false, {
      locks,
      storage: local,
      recover: recover ?? (() => recoverLocked(local)),
    });
    return result;
  });
}
