import { test, expect } from './fixtures';
import {
  readFinanceSnapshot,
  choose,
  fill,
  reveal,
  newAccount,
  newOperation,
  financeSection,
} from './helpers';
import { mkdirSync } from 'node:fs';
const PRIMARY = 'https://open.er-api.com/v6/latest/USD';
const BACKUP = 'https://www.cbr-xml-daily.ru/daily_json.js';
const provider = (rub = 100, eur = 0.8) => ({
  result: 'success',
  base_code: 'USD',
  rates: { USD: 1, RUB: rub, EUR: eur },
  time_last_update_unix: Math.floor(Date.now() / 1000) - 3600,
  time_next_update_unix: Math.floor(Date.now() / 1000) + 23 * 3600,
});
const usd = (page) => page.getByLabel('Курс USD к RUB', { exact: true });
const eur = (page) => page.getByLabel('Курс EUR к RUB', { exact: true });
const form = (page, name) =>
  page
    .locator('form')
    .filter({ has: page.getByRole('heading', { name, exact: true }) });
const metric = (page, name) =>
  page
    .locator('.finance-summary > div')
    .filter({ has: page.getByText(name, { exact: true }) })
    .locator('strong');
async function finance(page) {
  await page.goto('./');
  await page.getByRole('button', { name: 'Финансы', exact: true }).click();
  await financeSection(page, 'Настройки финансов');
  await expect(
    page.getByRole('heading', { name: 'Курсы валют', exact: true }),
  ).toBeVisible();
}
async function readyWorker(page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise((resolve) =>
        navigator.serviceWorker.addEventListener('controllerchange', resolve, {
          once: true,
        }),
      );
  });
}

test('loads RUB quotes automatically, caches them on reload and works fully offline', async ({
  page,
  context,
}) => {
  test.skip(
    process.env.PW_DEV_SERVER === '1',
    'Полная офлайн-перезагрузка проверяется в production',
  );
  let requests = 0;
  await context.route(PRIMARY, (route) => {
    requests++;
    return route.fulfill({ json: provider() });
  });
  await finance(page);
  await expect(usd(page)).toHaveText('100,00 RUB');
  await expect(eur(page)).toHaveText('125,00 RUB');
  await page.reload();
  await financeSection(page, 'Настройки финансов');
  await expect(usd(page)).toHaveText('100,00 RUB');
  expect(requests).toBe(1);
  await readyWorker(page);
  await context.setOffline(true);
  await page.reload();
  await financeSection(page, 'Настройки финансов');
  await expect(usd(page)).toHaveText('100,00 RUB');
  await expect(page.getByText('Офлайн', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Обновить курсы', exact: true }),
  ).toBeDisabled();
  await financeSection(page, 'Настройки финансов');
  await choose(
    page,
    page.getByRole('combobox', { name: 'Режим курсов' }),
    'Вручную',
  );
  const manual = form(page, 'Ручные курсы к RUB');
  await fill(page, manual.getByLabel('1 USD, RUB'), '80');
  await fill(page, manual.getByLabel('1 EUR, RUB'), '96');
  await manual
    .getByRole('button', { name: 'Сохранить курсы', exact: true })
    .click();
  await expect(usd(page)).toHaveText('80,00 RUB');
  await expect(eur(page)).toHaveText('96,00 RUB');
  await page.reload();
  await financeSection(page, 'Настройки финансов');
  await expect(usd(page)).toHaveText('80,00 RUB');
  expect(requests).toBe(1);
  await context.setOffline(false);
});

test('uses all quotes from the backup when the primary source fails', async ({
  page,
  context,
}) => {
  await context.route(PRIMARY, (route) =>
    route.fulfill({ status: 503, body: 'unavailable' }),
  );
  await context.route(BACKUP, (route) =>
    route.fulfill({
      json: {
        Date: new Date(Date.now() - 1000).toISOString(),
        Valute: {
          USD: { Value: 900, Nominal: 10 },
          EUR: { Value: 198, Nominal: 2 },
        },
      },
    }),
  );
  await finance(page);
  await expect(usd(page)).toHaveText('90,00 RUB');
  await expect(eur(page)).toHaveText('99,00 RUB');
  await expect(page.getByText(/Курсы ЦБ через CBR-XML-Daily ·/)).toBeVisible();
});

test('unavailable providers keep saved quotes and display their actual age', async ({
  page,
}) => {
  await finance(page);
  await page.getByRole('button', { name: 'Настройки', exact: true }).click();
  const now = Date.now();
  const fixture = {
    format: 'personal-os-2',
    app: { theme: 'dark', active: 'finance', goals: [], tasks: [] },
    finance: {
      version: 2,
      accounts: [],
      debts: [],
      categories: [],
      pending: [],
      operations: [],
      rates: { USD: '1', EUR: '1.25', RUB: '0.01' },
      fx: {
        mode: 'auto',
        applied: 'automatic',
        revision: 'cached-fixture',
        lastAttemptAt: now - 120000,
        automatic: {
          quotesRub: { USD: '100', EUR: '125', RUB: '1' },
          source: 'exchange-rate-api',
          asOf: now - 3 * 86400000,
          fetchedAt: now - 3 * 86400000,
          nextUpdateAt: now - 2 * 86400000,
        },
      },
    },
  };
  await page.locator('input[type="file"]').setInputFiles({
    name: 'rates-fixture.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(fixture)),
  });
  await expect(usd(page)).toHaveText('100,00 RUB');
  await page
    .getByRole('button', { name: 'Обновить курсы', exact: true })
    .click();
  await expect(page.getByText(/Источники сейчас недоступны/)).toBeVisible();
  await expect(usd(page)).toHaveText('100,00 RUB');
  await expect(eur(page)).toHaveText('125,00 RUB');
  await expect(page.getByText(/Данные источника устарели/)).toBeVisible();
});

test('manual RUB mode is validated, persists, and supports other currencies', async ({
  page,
}) => {
  await finance(page);
  await financeSection(page, 'Настройки финансов');
  await choose(
    page,
    page.getByRole('combobox', { name: 'Режим курсов' }),
    'Вручную',
  );
  const manual = form(page, 'Ручные курсы к RUB');
  await fill(page, manual.getByLabel('1 USD, RUB'), '0');
  await fill(page, manual.getByLabel('1 EUR, RUB'), '110');
  await manual
    .getByRole('button', { name: 'Сохранить курсы', exact: true })
    .click();
  await expect(page.getByRole('status')).toContainText('больше нуля');
  await fill(page, manual.getByLabel('1 USD, RUB'), '100');
  await manual
    .getByRole('button', { name: 'Сохранить курсы', exact: true })
    .click();
  await expect(eur(page)).toHaveText('110,00 RUB');
  await page.getByText('Другие валюты — ручной ввод', { exact: true }).click();
  await fill(page, page.getByLabel('Код валюты', { exact: true }), 'GBP');
  await fill(page, page.getByLabel('RUB за 1 единицу', { exact: true }), '150');
  await page
    .getByRole('button', { name: 'Сохранить другую валюту', exact: true })
    .click();
  await expect(
    page.getByText('1 GBP = 150,00 RUB', { exact: true }),
  ).toBeVisible();
  await page.reload();
  await financeSection(page, 'Настройки финансов');
  await expect(usd(page)).toHaveText('100,00 RUB');
  await expect(page.getByRole('combobox', { name: 'Режим курсов' })).toHaveText(
    'Вручную',
  );
});

test('refresh revalues balances but preserves old expenses and description-only edits', async ({
  page,
  context,
}) => {
  let version = 0;
  await context.route(PRIMARY, (route) =>
    route.fulfill({ json: version ? provider(120, 1) : provider() }),
  );
  await finance(page);
  await expect(usd(page)).toHaveText('100,00 RUB');
  await newAccount(page);
  const account = form(page, 'Добавить счёт');
  await fill(
    page,
    account.getByLabel('Название', { exact: true }),
    'FX account',
  );
  await choose(
    page,
    account.getByRole('combobox', { name: 'Валюта', exact: true }),
    'EUR',
  );
  await fill(page, account.getByLabel('Начальный остаток'), '100');
  await account.getByRole('button', { name: 'Создать', exact: true }).click();
  await expect(metric(page, 'Активы')).toHaveText('12 500,00 ₽');
  await newOperation(page);
  const operation = form(page, 'Новая операция');
  await choose(
    page,
    operation.getByRole('combobox', { name: 'Счёт', exact: true }),
    'FX account · EUR',
  );
  await fill(page, operation.getByLabel('Описание'), 'Historical FX expense');
  await fill(page, operation.getByLabel('Сумма', { exact: true }), '10');
  // The provider values the balance. Explicitly confirm the operation's own rate.
  const date = await operation.getByLabel('Дата', { exact: true }).inputValue();
  await operation
    .getByRole('button', { name: 'Проверить пересчёт', exact: true })
    .click();
  const side = operation.locator('[data-valuation]');
  await expect(side.locator('legend')).toContainText(date);
  await side.getByLabel('RUB за 1 USD').fill('100');
  await side.getByLabel('RUB за 1 EUR').fill('125');
  const consent = side.getByRole('checkbox', {
    name: /Подтверждаю.*ручной ввод/,
  });
  await expect(consent).not.toBeChecked();
  await expect(side).toContainText('12,50 USD');
  await consent.check();
  await expect(consent).toBeChecked();
  await operation
    .getByRole('button', { name: 'Сохранить операцию', exact: true })
    .click();
  await expect(metric(page, 'Расходы за всё время')).toHaveText('1 250,00 ₽');
  const readExpense = async () => {
    const { operations } = await readFinanceSnapshot(page);
    const expenses = operations.filter((o) => o.type === 'expense');
    expect(expenses).toHaveLength(1);
    return expenses[0];
  };
  const saved = await readExpense();
  expect(saved).toMatchObject({
    title: 'Historical FX expense',
    date,
    amount: 1000,
    rub: 125000,
    usd: 1250,
    rateToRub: '125',
    valuations: {
      amount: {
        USD: {
          source: 'manual-historical',
          date,
          value: 1250,
          rates: { USD: '100', EUR: '125', RUB: '1' },
          fact: {
            id: saved.id,
            side: 'amount',
            date,
            currency: 'EUR',
            amount: 1000,
            entity: saved.account,
          },
        },
      },
    },
  });
  await financeSection(page, 'Настройки финансов');
  version = 1;
  await page.clock.install();
  await page.clock.fastForward(61000);
  await page
    .getByRole('button', { name: 'Обновить курсы', exact: true })
    .click();
  await expect(eur(page)).toHaveText('120,00 RUB');
  await expect(metric(page, 'Активы')).toHaveText('10 800,00 ₽');
  await expect(metric(page, 'Расходы за всё время')).toHaveText('1 250,00 ₽');
  expect(await readExpense()).toEqual(saved);
  await financeSection(page, 'Журнал');
  const row = page.getByRole('row').filter({
    has: page.getByRole('cell', {
      name: 'Historical FX expense',
      exact: true,
    }),
  });
  await row.getByRole('button', { name: 'Изменить', exact: true }).click();
  const edit = form(page, 'Редактировать операцию');
  await fill(page, edit.getByLabel('Описание'), 'Updated note');
  await edit
    .getByRole('button', { name: 'Сохранить операцию', exact: true })
    .click();
  await expect(metric(page, 'Расходы за всё время')).toHaveText('1 250,00 ₽');
  await expect(edit).toBeHidden();
  expect(await readExpense()).toEqual({ ...saved, title: 'Updated note' });
  await page.evaluate(() => window.scrollTo(0, 0));
  mkdirSync('.artifacts', { recursive: true });
  await page.screenshot({ path: '.artifacts/rates-rub-dark.png' });
  await page
    .getByRole('button', { name: 'Переключить тему', exact: true })
    .click();
  await page.screenshot({ path: '.artifacts/rates-rub-light.png' });
});
