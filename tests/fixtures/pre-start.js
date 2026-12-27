import 'fake-indexeddb/auto';
import { migrate, validate, upgradeFinance } from '../../src/finance/core.js';
import {
  db,
  checkAccess,
  initialRevision,
} from '../../src/storage/database.js';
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
import { migrateRuns, validateSport } from '../../src/sport/core.js';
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

import { startup } from '../../src/storage/startup.js';
const values = new Map();
export const storage = {
  getItem: (key) => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, value),
};
export const locks = { request: (name, options, run) => run() };
export async function ready() {
  await db.open();
  values.clear();
  if (await db.state.count()) {
    storage.setItem(
      'personal-os-2027',
      JSON.stringify({ goals: [], tasks: [], habitTrackers: [] }),
    );
    await db.meta.put({
      id: 'control',
      phase: 'upgrade',
      hasSport: !!(await db.sport.count()),
    });
  }
  return startup({
    initial: { goals: [], tasks: [], habitTrackers: [] },
    locks,
    storage,
  });
}

export async function inspectFinance() {
  return db.transaction('r', db.meta, db.state, db.sport, async () => {
    await checkAccess();
    return upgradeFinance((await db.state.get('main')).data);
  });
}
export async function inspectSport() {
  return db.transaction('r', db.meta, db.state, db.sport, async () => {
    await checkAccess();
    return (await db.sport.get('main'))?.data;
  });
}
