import { financeSection } from './helpers';
import { test, expect } from './fixtures';
import {
  appKey,
  database,
  legacyApp,
  financeV2,
  backupV2,
  seedLegacy,
} from '../tests/fixtures/r02.js';
const strict = process.env.R02_STRICT === '1';

test('R02 A9 P0-01 F-10: compare the same missing valuation across summaries', async ({
  page,
}) => {
  await page.route('**/r02-seed', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<html></html>' }),
  );
  await page.goto('./r02-seed');
  await page.evaluate(seedLegacy, {
    key: appKey,
    app: legacyApp(),
    name: database,
    finance: financeV2(),
  });
  await page.goto('./');
  await expect(
    page
      .locator('.stat-card')
      .filter({ hasText: 'Доход за всё время' })
      .locator('.stat-value'),
  ).toHaveText('Требуется сверка');
  await page.getByRole('button', { name: 'Финансы', exact: true }).click();
  await expect(page.getByText(/Итоги могут быть неполными/)).toBeVisible();
  await financeSection(page, 'Обзор');
  const income = page
    .getByText('Доходы за всё время', { exact: true })
    .locator('..')
    .locator('strong');
  await expect(income).toHaveText(strict ? 'Требуется сверка' : '0,00 ₽');
});

test('R02 A9 P0-02 R-02: file selection before confirmation', async ({
  page,
}) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Настройки', exact: true }).click();
  await page.evaluate((key) => {
    window.writes = [];
    window.beforeApp = localStorage.getItem(key);
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (row, ...args) {
      const request = put.call(this, row, ...args);
      const store = this.name;
      this.transaction.addEventListener('complete', () =>
        window.writes.push([
          store,
          row.id,
          row.data?.operations?.[0]?.id ?? null,
        ]),
      );
      return request;
    };
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, value) {
      set.call(this, k, value);
      if (k === key)
        window.writes.push(['app', JSON.parse(value).goals?.[0]?.id]);
    };
  }, appKey);
  await page.locator('input[type=file]').setInputFiles({
    name: 'synthetic.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backupV2())),
  });
  await expect(
    page.getByText(strict ? /Предпросмотр/ : 'Данные восстановлены', {
      exact: true,
    }),
  ).toBeVisible();
  const writes = await page.evaluate(() => window.writes);
  console.log('R-02', writes);
  if (strict) {
    expect(writes).toEqual([]);
    expect(
      await page.evaluate(
        (key) => localStorage.getItem(key) === window.beforeApp,
        appKey,
      ),
    ).toBe(true);
  } else {
    expect(writes).toContainEqual(['state', 'main', 'old-income']);
    expect(writes).toContainEqual(['sport', 'main', null]);
    expect(writes).toContainEqual(['app', 'copy-goal']);
  }
});
