import { db, checkAccess, initialRevision } from '../storage/database.js';
import { emptySport, migrateRuns, validateSport } from './core.js';
export async function initializeSport(rows) {
  return db.transaction('rw', db.meta, db.state, db.sport, async () => {
    await checkAccess();
    const row = await db.sport.get('main');
    if (row) return validateSport(row.data);
    const data = migrateRuns(rows);
    await db.sport.put({ id: 'main', ...initialRevision, data });
    return data;
  });
}
export async function sportSnapshot() {
  return db.transaction('r', db.meta, db.state, db.sport, async () => {
    await checkAccess();
    const row = await db.sport.get('main');
    return row?.data;
  });
}
export async function mutateSport(fn) {
  return db.transaction('rw', db.meta, db.state, db.sport, async () => {
    await checkAccess();
    const row = await db.sport.get('main');
    const next = validateSport(fn(structuredClone(row?.data || emptySport())));
    await db.sport.put({ ...initialRevision, ...row, id: 'main', data: next });
    return next;
  });
}
