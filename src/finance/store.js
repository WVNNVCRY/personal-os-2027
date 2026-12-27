import { empty, migrate, validate, upgradeFinance } from './core.js';
import { db, checkAccess, initialRevision } from '../storage/database.js';
// Compatibility for existing database integration tests.
export { db };
export async function initialize(legacy) {
  return db.transaction('rw', db.meta, db.state, db.sport, async () => {
    await checkAccess();
    let row = await db.state.get('main');
    if (!row) {
      row = { id: 'main', ...initialRevision, data: migrate(legacy) };
      await db.state.add(row);
    }
    const data = upgradeFinance(row.data);
    if (data !== row.data) await db.state.put({ ...row, data });
    return data;
  });
}
export async function mutate(fn) {
  return db.transaction('rw', db.meta, db.state, db.sport, async () => {
    await checkAccess();
    const row = await db.state.get('main');
    const next = validate(
      upgradeFinance(fn(structuredClone(upgradeFinance(row?.data || empty())))),
    );
    await db.state.put({ ...initialRevision, ...row, id: 'main', data: next });
    return next;
  });
}
export async function snapshot() {
  return db.transaction('r', db.meta, db.state, db.sport, async () => {
    await checkAccess();
    const row = await db.state.get('main');
    return row ? upgradeFinance(row.data) : undefined;
  });
}
