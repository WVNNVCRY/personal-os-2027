export const appKey = 'personal-os-2027';
export const database = 'personal-os-finance-v2';

export function legacyApp() {
  return {
    goals: [],
    tasks: [],
    runs: [],
    habitTrackers: [],
    resetId: 'synthetic-r02',
  };
}

export function financeV2() {
  return {
    version: 2,
    accounts: [
      {
        id: 'usd-account',
        name: 'Synthetic USD',
        type: 'Наличные',
        currency: 'USD',
      },
    ],
    debts: [],
    categories: [],
    pending: [],
    rates: { USD: '1', RUB: '0.01', EUR: '1.25' },
    operations: [
      {
        id: 'old-income',
        account: 'usd-account',
        type: 'income',
        amount: 10000,
        usd: 10000,
        date: '2026-01-01',
        order: 1,
        title: 'Старый доход',
      },
    ],
  };
}

export function backupV2() {
  const app = legacyApp();
  app.goals.push({
    id: 'copy-goal',
    title: 'Тестовая цель',
    progress: 0,
    status: 'В процессе',
    deadline: '2027-01-01',
    category: 'Тест',
  });
  return { format: 'personal-os-2', app, finance: financeV2() };
}

// Runs in an empty origin before the application opens its first connection.
export async function seedLegacy(
  { key, app, name, finance },
  storage = localStorage,
) {
  if (storage.getItem(key) !== null) throw Error('Expected fresh storage');
  storage.setItem(key, JSON.stringify(app));
  await new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 10);
    request.onupgradeneeded = () =>
      request.result.createObjectStore('state', { keyPath: 'id' });
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('state', 'readwrite');
      tx.objectStore('state').add({ id: 'main', data: finance });
      tx.onabort = () => reject(tx.error);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
    };
  });
}
