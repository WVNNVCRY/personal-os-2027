import { choose, fill, newAccount, newOperation } from './helpers';
import { test, expect } from './fixtures';
import {
  appKey,
  database,
  legacyApp,
  financeV2,
  seedLegacy,
} from '../tests/fixtures/r02.js';

const repeat = {
  id: 'initial',
  version: 1,
  type: 'repeat',
  name: 'Initial goal',
  note: '',
  target: 2,
  logs: { '2026-03-08': 2 },
};
const changed = {
  ...repeat,
  id: 'changed',
  version: 2,
  name: 'Changed goal',
  targetHistory: [{ from: '2026-03-09', target: 4 }],
};

for (const timezoneId of ['America/New_York', 'Asia/Tokyo']) {
  test.describe(timezoneId, () => {
    test.use({ timezoneId });
    test('Checkpoint 02: migrate both habit versions with Finance and reopen', async ({
      page,
    }) => {
      const app = { ...legacyApp(), habitTrackers: [repeat, changed] };
      await openLegacy(page, app);
      for (let attempt = 0; attempt < 2; attempt++) {
        await page.reload();
        await page
          .getByRole('button', { name: 'Привычки', exact: true })
          .click();
        await expect(
          page.getByText('Changed goal', { exact: true }).first(),
        ).toBeVisible();
        expect(
          await page.evaluate(
            (key) => JSON.parse(localStorage.getItem(key)).habitTrackers,
            appKey,
          ),
        ).toEqual(app.habitTrackers);
        await page
          .getByRole('button', { name: 'Финансы', exact: true })
          .click();
        await expect(
          page.getByText(/Итоги могут быть неполными/),
        ).toBeVisible();
      }
    });
  });
}

test('Checkpoint 02: pending blocks startup across reloads without replacing the key', async ({
  page,
}) => {
  await page.goto('./');
  await expect(
    page.getByRole('button', { name: 'Привычки', exact: true }),
  ).toBeVisible();
  const raw = await page.evaluate(
    async ({ name, key }) => {
      await new Promise((resolve, reject) => {
        const request = indexedDB.open(name);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction('meta', 'readwrite');
          const meta = tx.objectStore('meta');
          const row = meta.get('control');
          row.onsuccess = () =>
            meta.put({ ...row.result, pending: { operationId: 'synthetic' } });
          tx.onabort = () => reject(tx.error);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
        };
      });
      return localStorage.getItem(key);
    },
    { name: database, key: appKey },
  );
  for (let attempt = 0; attempt < 2; attempt++) {
    await page.reload();
    await expect(page.getByRole('alert')).toContainText(
      'Требуется восстановление',
    );
    expect(
      await page.evaluate((key) => localStorage.getItem(key), appKey),
    ).toBe(raw);
  }
});

async function openLegacy(page, app) {
  await page.route('**/checkpoint-seed', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<html></html>' }),
  );
  await page.goto('./checkpoint-seed');

  await page.evaluate(seedLegacy, {
    key: appKey,
    name: database,
    app,
    finance: financeV2(),
  });
  await page.goto('./');
}

test('Checkpoint 02: an unvalued legacy fact cannot turn the preview into confirmed zeros', async ({
  page,
}) => {
  await openLegacy(page, legacyApp());
  await page.getByRole('button', { name: 'Финансы', exact: true }).click();
  await newAccount(page);
  const account = page.locator('#account-create-form');
  await fill(page, account.getByLabel('Название', { exact: true }), 'Тест');
  await fill(page, account.getByLabel('Начальный остаток'), '1000');
  await fill(page, account.getByLabel('Дата остатка'), '2026-01-01');
  await account.getByRole('button', { name: 'Создать', exact: true }).click();
  await newOperation(page);
  const form = page.locator('#operation-form');
  await fill(page, form.getByLabel('Описание'), 'Покупка');
  await fill(page, form.getByLabel('Дата', { exact: true }), '2026-01-02');
  await fill(page, form.getByLabel('Сумма', { exact: true }), '10');
  await choose(
    page,
    form.getByRole('combobox', { name: 'Счёт', exact: true }),
    'Тест · RUB',
  );
  await page.getByRole('button', { name: 'Проверить пересчёт' }).click();
  await expect(page.locator('.operation-review-metrics dd')).toHaveText(
    Array(3).fill('Требуется сверка'),
  );
  await expect(page.locator('.operation-review-row b')).toHaveText('990,00 ₽');
});
