import { db } from '../storage/database.js';
import { emptySport, migrateRuns, validateSport } from './core.js';
export async function initializeSport(rows) {
  return db.transaction('rw', db.sport, async () => {
    const row = await db.sport.get('main');
    if (row) return validateSport(row.data);
    const data = migrateRuns(rows);
    await db.sport.put({ id: 'main', data });
    return data;
  });
}
export async function sportSnapshot() {
  const row = await db.sport.get('main');
  return row?.data;
}
export async function mutateSport(fn) {
  return db.transaction('rw', db.sport, async () => {
    const row = await db.sport.get('main');
    const next = validateSport(fn(structuredClone(row?.data || emptySport())));
    await db.sport.put({ id: 'main', data: next });
    return next;
  });
}
