import Dexie from 'dexie';
import { empty, migrate, validate, upgradeFinance } from './core.js';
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
db.version(3).stores({ state: 'id', sport: 'id' });
export async function initialize(legacy) {
  return db.transaction('rw', db.state, async () => {
    let row = await db.state.get('main');
    if (!row) {
      row = { id: 'main', data: migrate(legacy) };
      await db.state.add(row);
    }
    const data = upgradeFinance(row.data);
    if (data !== row.data) await db.state.put({ ...row, data });
    return data;
  });
}
export async function mutate(fn) {
  return db.transaction('rw', db.state, async () => {
    const row = await db.state.get('main');
    const next = validate(
      upgradeFinance(fn(structuredClone(upgradeFinance(row?.data || empty())))),
    );
    await db.state.put({ id: 'main', data: next });
    return next;
  });
}
export async function snapshot() {
  const row = await db.state.get('main');
  return row ? upgradeFinance(row.data) : undefined;
}
