import { validateSport } from '../sport/data.js';
import Dexie from 'dexie';
import { validate, upgradeFinance } from '../finance/data.js';
export const lockName = 'personal-os-2027:data';
export const db = new Dexie('personal-os-finance-v2');
db.version(1).stores({ state: 'id' });
// Schema bump closes old-bundle connections before migrating the shared row.
db.version(2)
  .stores({ state: 'id' })
  .upgrade(async (transaction) => {
    requireUpgradeLock();
    const row = await transaction.table('state').get('main');
    if (row)
      await transaction
        .table('state')
        .put({ ...row, data: validate(upgradeFinance(row.data)) });
  });
// Dedicated sports store shares the database for atomic backup/reset operations.
// Only pre-sport schemas can prove that a missing sport row is expected.
const addingSport = new WeakSet();
db.version(3)
  .stores({ state: 'id', sport: 'id' })
  .upgrade((tx) => {
    requireUpgradeLock();
    addingSport.add(tx.idbtrans);
  });

export const initialRevision = { revision: 0, lastOperationId: null };

export function checkVersion(row) {
  if (
    !Number.isSafeInteger(row?.revision) ||
    row.revision < 0 ||
    !(
      (row.lastOperationId === null && row.revision === 0) ||
      (typeof row.lastOperationId === 'string' && row.lastOperationId.trim())
    )
  )
    throw Error('Повреждена версия записи');
}

let stopped;
let gated = false;

// Close command access before lock acquisition, including denied or failed starts.
let platform;
export function getPlatform() {
  return (
    platform ?? {
      locks: globalThis.navigator?.locks,
      storage: globalThis.localStorage,
    }
  );
}
export function gateStartup(active, environment) {
  platform = environment;
  gated = active;
}

// A null manager is retained deliberately on read-only opens.
function requireUpgradeLock() {
  if (platform?.locks === null)
    throw Error('Для обновления базы необходим Web Locks.');
}
export function assertActive() {
  if (stopped) throw stopped;
}

db.on('versionchange', () => {
  stopped = Error('Версия базы изменилась. Перезагрузите страницу.');
  db.close();
});
db.on('blocked', () => {
  stopped = Error('Закройте другие вкладки приложения и повторите запуск.');
});
db.on('populate', (tx) => {
  requireUpgradeLock();
  return tx.table('meta').add({ id: 'control', phase: 'fresh' });
});

db.version(4)
  .stores({ meta: 'id', drafts: 'id' })
  .upgrade(async (tx) => {
    requireUpgradeLock();
    assertActive();
    const state = tx.table('state');
    const sport = tx.table('sport');
    const finance = await state.get('main');
    const activity = await sport.get('main');
    if (!finance || ![2, 3].includes(finance.data?.version))
      throw Error('Повреждена прежняя финансовая запись');
    if (!activity && !addingSport.has(tx.idbtrans))
      throw Error('Отсутствует спортивная запись');
    await state.put({
      ...finance,
      ...initialRevision,
      data: validate(upgradeFinance(finance.data)),
    });
    if (activity)
      await sport.put({
        ...activity,
        ...initialRevision,
        data: validateSport(activity.data),
      });
    await tx
      .table('meta')
      .add({ id: 'control', phase: 'upgrade', hasSport: !!activity });
  });

// The caller supplies the Dexie transaction. Ready rows must already exist.
export async function checkAccess({ allowPending = false } = {}) {
  assertActive();
  if (gated) throw Error('Запуск не завершён');
  const control = await db.meta.get('control');
  if (
    !control ||
    (!allowPending && control.pending != null) ||
    !['fresh', 'upgrade', 'ready'].includes(control.phase)
  )
    throw Error('Доступ к данным приостановлен');
  // A replacement may have interrupted a row update. Let the lock owner
  // handle its marker before interpreting any affected row or common key.
  if (allowPending && control.pending != null) return control;
  if (control.phase === 'ready') {
    checkVersion(await db.state.get('main'));
    checkVersion(await db.sport.get('main'));
  }
  return control;
}

export { createWriter, read, baseOf } from './protocol.js';
