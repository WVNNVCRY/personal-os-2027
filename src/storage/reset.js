import { db } from '../finance/store.js';
import { empty } from '../finance/core.js';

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
export async function resetLocalData(replacement, storage = localStorage) {
  const serialized = JSON.stringify(replacement);
  const previous = storage.getItem(APP_STORAGE_KEY);
  const finance = empty();
  let wroteLocal = false;
  try {
    await db.transaction('rw', db.state, async () => {
      await db.state.put({ id: 'main', data: finance });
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
