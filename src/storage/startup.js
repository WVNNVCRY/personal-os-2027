import {
  db,
  gateStartup,
  assertActive,
  initialRevision,
  checkVersion,
} from './database.js';
import { APP_STORAGE_KEY } from './reset.js';
import { migrate, validate } from '../finance/data.js';
import { migrateRuns, validateSport } from '../sport/data.js';
import { validateHabits } from '../habits/data.js';

function decode(raw) {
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

async function prepare(storage, initial, recover) {
  assertActive();
  await db.open();
  assertActive();
  const control = await db.meta.get('control');
  if (!control) throw Error('Отсутствует контрольная запись');
  if (control.pending != null) {
    await recover?.(control.pending);
    throw Error('Требуется восстановление данных. Доступ приостановлен.');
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
        resetId: app?.resetId ?? '',
        ...initialRevision,
      };
  decode(JSON.stringify(next));
  const ready = control.phase === 'ready';
  await db.transaction(
    ready ? 'r' : 'rw',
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
      if (finance || !fresh) {
        checkVersion(finance);
        validate(finance.data);
        if (
          ![3, 4].includes(finance.data.version) ||
          (!ready && finance.data.version !== 3)
        )
          throw Error('Неверная версия миграции');
      } else
        await db.state.add({
          id: 'main',
          ...initialRevision,
          data: validate(migrate(next)),
        });
      if (sport || ready || control.hasSport) {
        checkVersion(sport);
        validateSport(sport.data);
      } else
        await db.sport.add({
          id: 'main',
          ...initialRevision,
          data: validateSport(migrateRuns(next.runs)),
        });
      if (!ready) {
        await db.meta.put({
          id: 'control',
          phase: 'ready',
          resetId: next.resetId,
          pending: null,
        });
        assertActive();
        if (storage.getItem(APP_STORAGE_KEY) !== raw)
          throw Error('Общие данные изменились');
        storage.setItem(APP_STORAGE_KEY, JSON.stringify(next));
      }
    },
  );
  return next;
}

export async function startup({
  initial,
  storage,
  locks = globalThis.navigator?.locks,
  recover,
}) {
  gateStartup(true);
  if (!locks?.request) throw Error('Для запуска записи необходим Web Locks.');
  return locks.request(
    'personal-os-2027:data',
    { mode: 'exclusive' },
    async () => {
      const result = await prepare(
        storage ?? globalThis.localStorage,
        initial,
        recover,
      );
      assertActive();
      gateStartup(false);
      return result;
    },
  );
}
