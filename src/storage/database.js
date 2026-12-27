import { validateSport } from '../sport/data.js';
import Dexie from 'dexie';
import { validate, upgradeFinance } from '../finance/data.js';
export const db = new Dexie('personal-os-finance-v2');
db.version(1).stores({ state: 'id' });
// Schema bump closes old-bundle connections before migrating the shared row.
db.version(2)
  .stores({ state: 'id' })
  .upgrade(async (transaction) => {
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
export function gateStartup(active) {
  gated = active;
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
db.on('populate', (tx) =>
  tx.table('meta').add({ id: 'control', phase: 'fresh' }),
);

db.version(4)
  .stores({ meta: 'id', drafts: 'id' })
  .upgrade(async (tx) => {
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

// Old adapter entry points may run during bootstrap, never recreate a ready row.
export async function checkAccess() {
  assertActive();
  if (gated) throw Error('Запуск не завершён');
  const control = await db.meta.get('control');
  if (
    !control ||
    control.pending != null ||
    !['fresh', 'upgrade', 'ready'].includes(control.phase)
  )
    throw Error('Доступ к данным приостановлен');
  if (control.phase === 'ready') {
    checkVersion(await db.state.get('main'));
    checkVersion(await db.sport.get('main'));
  }
  return control;
}
