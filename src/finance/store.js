import Dexie from 'dexie';
import { empty, migrate, validate } from './core.js';
export const db = new Dexie('personal-os-finance-v2');
db.version(1).stores({ state: 'id' });
export async function initialize(legacy) {
  return db.transaction('rw', db.state, async () => {
    let row = await db.state.get('main');
    if (!row) {
      row = { id: 'main', data: migrate(legacy) };
      await db.state.add(row);
    }
    return row.data;
  });
}
export async function mutate(fn) {
  return db.transaction('rw', db.state, async () => {
    const row = await db.state.get('main');
    const next = validate(fn(structuredClone(row?.data || empty())));
    await db.state.put({ id: 'main', data: next });
    return next;
  });
}
export async function snapshot() {
  return (await db.state.get('main'))?.data;
}
