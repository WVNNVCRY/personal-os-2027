import { db, checkAccess, initialRevision } from '../storage/database.js';
import { empty, validate, upgradeFinance } from '../finance/data.js';
import { emptySport, validateSport } from '../sport/data.js';

export const APP_STORAGE_KEY = 'personal-os-2027';
export function readResetId(raw) {
  try {
    return JSON.parse(raw || '{}')?.resetId || '';
  } catch {
    return '';
  }
}

// Only this app's key/database are affected, never localStorage.clear().
// A storage write failure aborts the financial transaction. If the IndexedDB
// commit fails afterwards, restore the previous LocalStorage value as well.
export async function restoreLocalData(
  replacement,
  finance,
  sport,
  storage = localStorage,
) {
  finance = validate(upgradeFinance(finance));
  sport = validateSport(sport);
  const serialized = JSON.stringify(replacement);
  const previous = storage.getItem(APP_STORAGE_KEY);
  let wroteLocal = false;
  try {
    await db.transaction('rw', db.meta, db.state, db.sport, async () => {
      const control = await checkAccess();
      if (control.phase === 'ready') {
        if (
          replacement.schemaVersion !== 1 ||
          typeof replacement.resetId !== 'string'
        )
          throw Error('Неверная версия замены');
        await db.meta.put({ ...control, resetId: replacement.resetId });
      }
      await db.state.put({ id: 'main', ...initialRevision, data: finance });
      await db.sport.put({ id: 'main', ...initialRevision, data: sport });
      storage.setItem(APP_STORAGE_KEY, serialized);
      wroteLocal = true;
    });
  } catch (error) {
    if (wroteLocal) {
      if (previous === null) storage.removeItem(APP_STORAGE_KEY);
      else storage.setItem(APP_STORAGE_KEY, previous);
    }
    throw error;
  }
  return finance;
}

export async function resetLocalData(replacement, storage = localStorage) {
  return restoreLocalData(replacement, empty(), emptySport(), storage);
}
