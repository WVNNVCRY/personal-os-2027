import { financeSection } from './helpers';
import { appKey } from '../tests/fixtures/r02.js';
import { inspect, isolateRates } from './r05-storage';
import { test, expect } from './fixtures';
import { readFileSync, mkdirSync } from 'node:fs';

const fixture = {
  format: 'personal-os-2',
  app: {
    theme: 'light',
    active: 'settings',
    goals: [
      { id: 'g', title: 'Test goal', progress: 20, status: 'В процессе' },
    ],
    tasks: [{ id: 't', title: 'Test task', done: false }],
    runs: [{ id: 'r', kind: 'Бег', km: 5, minutes: 25 }],
    books: [{ id: 'b', title: 'Test book', status: 'В планах' }],
    creative: [{ id: 'c', name: 'Test art' }],
    englishLogs: [{ id: 'e', hours: 2, skill: 'Чтение' }],
    englishLevel: 'B2',
    skills: { Чтение: 60 },
    notes: 'Test note',
    habitTrackers: [
      {
        id: 'h',
        version: 1,
        type: 'repeat',
        name: 'Test habit',
        note: '',
        target: 1,
        logs: { '2026-12-01': 1 },
      },
    ],
    debts: [{ id: 'legacy', balance: 20 }],
    transactions: [{ id: 'legacy-t', amount: 20 }],
  },
  finance: {
    version: 2,
    accounts: [
      {
        id: 'a',
        name: 'Reset test account',
        currency: 'USD',
        type: 'Наличные',
      },
    ],
    debts: [
      {
        id: 'd',
        name: 'Reset test card',
        currency: 'USD',
        type: 'card',
        rate: '0',
        minimum: '0',
        minimumMode: 'fixed',
        limit: 0,
      },
    ],
    categories: [{ id: 'c', name: 'Test category' }],
    rates: { USD: '1', EUR: '1.1' },
    pending: [{ kind: 'transaction', source: { title: 'Test legacy' } }],
    operations: [
      {
        id: 'o',
        type: 'opening',
        account: 'a',
        amount: 10000,
        usd: 10000,
        date: '2026-12-01',
        order: 1,
      },
      {
        id: 'od',
        type: 'debtOpening',
        debt: 'd',
        amount: 5000,
        usd: 5000,
        date: '2026-12-01',
        order: 2,
      },
    ],
  },
};
async function seed(page) {
  await page.goto('./');
  await page.getByRole('button', { name: 'Настройки', exact: true }).click();
  await page.locator('input[type="file"]').setInputFiles({
    name: 'reset-fixture.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(fixture)),
  });
  await expect(
    page.getByText('Данные восстановлены', { exact: true }),
  ).toBeVisible();
}
const assets = (page) =>
  page
    .locator('.finance-summary > div')
    .filter({ has: page.getByText('Активы', { exact: true }) })
    .locator('strong');
async function showFinance(page) {
  await page.getByRole('button', { name: 'Финансы', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Финансы 2.0' }),
  ).toBeVisible();
}

test('reset requires confirmation; cancel and Escape preserve all records', async ({
  page,
}) => {
  await seed(page);
  const trigger = page.getByRole('button', {
    name: 'Очистить данные',
    exact: true,
  });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Очистить все данные?' });
  await expect(
    dialog.getByRole('button', { name: 'Отмена', exact: true }),
  ).toBeFocused();
  mkdirSync('.artifacts', { recursive: true });
  await page.screenshot({ path: '.artifacts/reset-confirmation.png' });
  await dialog.getByRole('button', { name: 'Отмена', exact: true }).click();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await dialog.press('Escape');
  await expect(dialog).toHaveCount(0);
  await showFinance(page);
  await expect(assets(page)).toHaveText('Нужен курс');
  await financeSection(page, 'Настройки финансов');
  await expect(
    page.getByText('Миграция: требуется сверка (1)', { exact: true }),
  ).toBeVisible();
});

test('confirmed reset clears every section, survives reload and refreshes other tabs', async ({
  page,
  context,
}) => {
  await seed(page);
  await page.evaluate(() =>
    localStorage.setItem('another-app-reset-fixture', 'keep'),
  );
  const other = await context.newPage();
  await other.goto('./');
  await showFinance(other);
  await expect(assets(other)).toHaveText('Нужен курс');
  await page
    .getByRole('button', { name: 'Очистить данные', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Да, очистить данные', exact: true })
    .click();
  await expect(page.getByText('Данные очищены', { exact: true })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(
    other.getByRole('heading', { name: 'Настройки.', exact: true }),
  ).toBeVisible();
  const download = page.waitForEvent('download');
  await page
    .getByRole('button', { name: 'Скачать резервную копию', exact: true })
    .click();
  const backup = JSON.parse(
    readFileSync(await (await download).path(), 'utf8'),
  );
  for (const key of [
    'goals',
    'tasks',
    'runs',
    'books',
    'debts',
    'transactions',
    'habits',
    'habitTrackers',
    'monthly',
    'englishLogs',
    'creative',
  ])
    expect(backup.app[key] || []).toEqual([]);
  expect(backup.app.notes).toBe('');
  expect(backup.app.skills).toBeUndefined();
  expect(backup.app.englishLevel).toBeUndefined();
  for (const key of [
    'accounts',
    'debts',
    'categories',
    'operations',
    'pending',
    'obligations',
  ])
    expect(backup.finance[key]).toEqual([]);
  expect(backup.finance.rates).toEqual({ RUB: '1' });
  expect(
    await page.evaluate(() =>
      localStorage.getItem('another-app-reset-fixture'),
    ),
  ).toBe('keep');
  await page.reload();
  await showFinance(page);
  await expect(assets(page)).toHaveText('0,00 ₽');
  await expect(page.getByRole('heading', { name: /Миграция/ })).toHaveCount(0);
  await page
    .getByRole('complementary')
    .getByRole('button', { name: 'Обзор', exact: true })
    .click();
  await expect(page.locator('.hero-progress > div')).toHaveAttribute(
    'style',
    'width: 0%;',
  );
  await showFinance(other);
  await expect(assets(other)).toHaveText('0,00 ₽');
});

test('failed reset displays an error and keeps account data', async ({
  page,
}) => {
  await isolateRates(page.context());
  await seed(page);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const before = await inspect(page);
  const restoreWrites = await page.evaluateHandle((appKey) => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === appKey && JSON.parse(value).resetId)
        throw Error('Test storage unavailable');
      return original.call(this, key, value);
    };
    return () => {
      Storage.prototype.setItem = original;
    };
  }, appKey);
  await page
    .getByRole('button', { name: 'Очистить данные', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Да, очистить данные', exact: true })
    .click();
  await expect(page.getByRole('alert')).toContainText(
    'Test storage unavailable',
  );
  await page.getByRole('button', { name: 'Отмена', exact: true }).click();
  // The rejected setItem never changed the key. Prove compensation
  // completed before allowing the separate navigation write.
  expect(before.rows[0][0].pending).toBeNull();
  expect(await inspect(page)).toEqual(before);
  await restoreWrites.evaluate((restore) => restore());
  await restoreWrites.dispose();
  await showFinance(page);
  await expect(assets(page)).toHaveText('Нужен курс');
  expect(errors).toEqual([]);
});
