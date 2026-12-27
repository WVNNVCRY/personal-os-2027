import { appKey, database } from '../tests/fixtures/r02.js';

// Aborting provider routes still persists an attempt and an error. Prevent
// automatic requests before startup in every tab. Compare the entire fx row.
export async function isolateRates(context) {
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'onLine', { get: () => false });
  });
}

export async function inspect(page) {
  return page.evaluate(
    async ({ appKey, database }) => {
      const request = indexedDB.open(database);
      const db = await new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const stores = ['meta', 'state', 'sport', 'drafts'];
      const tx = db.transaction(stores);
      const rows = await Promise.all(
        stores.map(
          (name) =>
            new Promise((resolve, reject) => {
              const read = tx.objectStore(name).getAll();
              read.onsuccess = () => resolve(read.result);
              read.onerror = () => reject(read.error);
            }),
        ),
      );
      db.close();
      return { raw: localStorage.getItem(appKey), rows };
    },
    { appKey, database },
  );
}
