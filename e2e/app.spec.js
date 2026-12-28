import {
  choose,
  fill,
  reveal,
  newAccount,
  newOperation,
  financeSection,
  allJournal,
} from './helpers';
import { test, expect } from './fixtures';
import { mkdirSync } from 'node:fs';

const form = (page, heading) =>
  page
    .locator('form')
    .filter({ has: page.getByRole('heading', { name: heading, exact: true }) });
const card = (page, name) =>
  page
    .locator('.finance-summary > div')
    .filter({ has: page.getByText(name, { exact: true }) })
    .locator('strong');
async function finance(page) {
  await page.goto('./');
  await page.getByRole('button', { name: 'Финансы', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Финансы 2.0' }),
  ).toBeVisible();
}
async function account(
  page,
  name = 'Test account',
  balance = '1000',
  currency = 'RUB',
) {
  await newAccount(page);
  const f = form(page, 'Добавить счёт');
  await fill(page, f.getByLabel('Название', { exact: true }), name);
  await choose(
    page,
    f.getByRole('combobox', { name: 'Валюта', exact: true }),
    currency,
  );
  await fill(page, f.getByLabel('Начальный остаток'), balance);
  await f.getByRole('button', { name: 'Создать', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}
async function operation(
  page,
  {
    type,
    title,
    amount,
    accountName,
    debtName,
    currency = 'RUB',
    beforeSave,
    ...components
  },
) {
  if (type === 'interest') {
    await financeSection(page, 'Долги и кредитки');
    await page
      .getByRole('button', { name: `Открыть долг ${debtName}`, exact: true })
      .click();
    const d = page.getByRole('dialog');
    await d
      .getByRole('button', { name: 'Начислить проценты', exact: true })
      .click();
    await fill(page, d.getByLabel('Описание'), title);
    await fill(page, d.getByLabel('Сумма', { exact: true }), amount);
    await d.getByRole('button', { name: 'Сохранить операцию долга' }).click();
    await expect(d.getByRole('status')).toContainText('Операция сохранена');
    await d.getByRole('button', { name: 'Закрыть окно' }).click();
    await allJournal(page);
    return;
  }
  await newOperation(page);
  const f = form(page, 'Новая операция');
  await choose(
    page,
    f.getByRole('combobox', { name: 'Тип', exact: true }),
    {
      expense: 'Расход',
      income: 'Доход',
      purchase: 'Покупка по кредитке',
      interest: 'Фактические проценты',
      repayment: 'Погашение',
    }[type],
  );
  if (type === 'repayment') {
    const editor = page.locator('.repayment-editor');
    await choose(
      page,
      editor.getByRole('combobox', { name: 'Долг', exact: true }),
      `${debtName} · RUB`,
    );
    const repayment = editor.locator('form');
    await choose(
      page,
      repayment.getByRole('combobox', { name: 'Счёт списания' }),
      `${accountName} · ${currency}`,
    );
    await fill(page, repayment.getByLabel('Описание'), title);
    await fill(
      page,
      repayment.getByLabel('Сумма погашения, RUB', { exact: true }),
      amount,
    );
    for (const [name, value] of Object.entries(components))
      if (name !== 'cash' || (await repayment.locator('[name="cash"]').count()))
        await fill(page, repayment.locator(`[name="${name}"]`), value);
    await repayment
      .getByRole('button', { name: 'Сохранить погашение' })
      .click();
    return;
  }
  await fill(page, f.getByLabel('Описание'), title);
  await fill(page, f.getByLabel('Сумма', { exact: true }), amount);
  if (accountName)
    await choose(
      page,
      f.getByRole('combobox', { name: 'Счёт', exact: true }),
      `${accountName} · ${currency}`,
    );
  if (debtName)
    await choose(
      page,
      f.getByRole('combobox', { name: 'Долг', exact: true }),
      `${debtName} · RUB`,
    );
  for (const [name, value] of Object.entries(components))
    await fill(page, f.locator(`[name="${name}"]`), value);
  await beforeSave?.(f);
  await f.getByRole('button', { name: 'Сохранить операцию' }).click();
}
const row = (page, title) =>
  page
    .getByRole('row')
    .filter({ has: page.getByRole('cell', { name: title, exact: true }) });

test('all sections open without runtime errors; theme persists', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('./');
  await expect(
    page.getByRole('heading', { name: 'Твой 2027 год.' }),
  ).toBeVisible();
  for (const [button, heading] of [
    [/^Цели и проекты/, 'Цели и проекты'],
    ['Финансы', 'Финансы 2.0'],
    ['Спорт', 'Спорт'],
    ['Английский', 'Английский'],
    ['Книги', 'Книги'],
    ['Планирование', 'Планирование'],
    ['Привычки', 'Привычки'],
    ['Творчество', 'Творчество'],
    ['Настройки', 'Настройки'],
  ]) {
    await page
      .getByRole('button', { name: button, exact: typeof button === 'string' })
      .click();
    await expect(
      page.getByRole('heading', {
        name: ['Финансы 2.0', 'Спорт'].includes(heading)
          ? heading
          : heading + '.',
        exact: true,
      }),
    ).toBeVisible();
  }
  await page.getByRole('button', { name: 'Светлая тема' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: 'Тёмная тема' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(errors).toEqual([]);
  mkdirSync('.artifacts', { recursive: true });
  await page.getByRole('button', { name: 'Финансы', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Финансы 2.0' }),
  ).toBeVisible();
  await page.screenshot({ path: '.artifacts/finance-dark.png' });
  await page.getByRole('button', { name: 'Переключить тему' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.screenshot({ path: '.artifacts/finance-light.png' });
});

test('account, expense, edit, delete and reload recalculate the same ledger', async ({
  page,
}) => {
  await finance(page);
  await account(page);
  await expect(card(page, 'Активы')).toHaveText('1 000,00 ₽');
  await operation(page, {
    type: 'expense',
    title: 'Test purchase',
    amount: '12.34',
    accountName: 'Test account',
  });
  await expect(row(page, 'Test purchase')).toBeVisible();
  await expect(card(page, 'Активы')).toHaveText('987,66 ₽');
  await expect(card(page, 'Расходы за всё время')).toHaveText('12,34 ₽');
  await row(page, 'Test purchase')
    .getByRole('button', { name: 'Изменить' })
    .click();
  const edit = form(page, 'Редактировать операцию');
  await fill(page, edit.getByLabel('Сумма', { exact: true }), '20');
  await edit.getByRole('button', { name: 'Сохранить операцию' }).click();
  await expect(card(page, 'Активы')).toHaveText('980,00 ₽');
  await page.reload();
  await expect(card(page, 'Активы')).toHaveText('980,00 ₽');
  await row(page, 'Test purchase')
    .getByRole('button', { name: 'Удалить' })
    .click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Подтвердить удаление операции' })
    .click();
  await expect(card(page, 'Активы')).toHaveText('1 000,00 ₽');
  await expect(card(page, 'Денежный поток за всё время')).toHaveText('0,00 ₽');
});

test('credit purchase, interest and split repayment do not double count expenses', async ({
  page,
}) => {
  await finance(page);
  await account(page);
  await financeSection(page, 'Долги и кредитки');
  await page
    .getByRole('button', { name: 'Добавить долг', exact: true })
    .click();
  const debt = form(page, 'Добавить долг');
  await fill(page, debt.getByLabel('Название', { exact: true }), 'Test card');
  await fill(page, debt.getByLabel('Основной долг', { exact: true }), '500');
  await fill(page, debt.getByLabel('Ближайшая дата платежа'), '2027-01-15');
  await debt.getByRole('button', { name: 'Создать долг' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Закрыть окно' })
    .click();
  await expect(card(page, 'Долги')).toHaveText('500,00 ₽');
  await operation(page, {
    type: 'purchase',
    title: 'Card purchase',
    amount: '50',
    debtName: 'Test card',
  });
  await expect(card(page, 'Долги')).toHaveText('550,00 ₽');
  await operation(page, {
    type: 'interest',
    title: 'Statement interest',
    amount: '10',
    debtName: 'Test card',
  });
  await expect(card(page, 'Расходы за всё время')).toHaveText('60,00 ₽');
  await operation(page, {
    type: 'repayment',
    title: 'Split payment',
    amount: '110',
    debtName: 'Test card',
    accountName: 'Test account',
    principal: '100',
    interest: '10',
    fees: '0',
    cash: '110',
  });
  await expect(card(page, 'Долги')).toHaveText('450,00 ₽');
  await expect(card(page, 'Активы')).toHaveText('890,00 ₽');
  await expect(card(page, 'Расходы за всё время')).toHaveText('60,00 ₽');
  await expect(card(page, 'Денежный поток за всё время')).toHaveText(
    '-110,00 ₽',
  );
  await row(page, 'Statement interest')
    .getByRole('button', { name: 'Удалить' })
    .click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Подтвердить удаление операции' })
    .click();
  await expect(page.getByRole('alert')).toContainText(
    'отрицательную задолженность',
  );
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Отмена', exact: true })
    .click();
  await expect(row(page, 'Statement interest')).toBeVisible();
});

test('invalid money is rejected without creating a partial operation', async ({
  page,
}) => {
  await finance(page);
  await account(page);
  await operation(page, {
    type: 'expense',
    title: 'Invalid amount',
    amount: '0.001',
    accountName: 'Test account',
  });
  await expect(page.getByRole('alert')).toContainText('2 знаков');
  await expect(row(page, 'Invalid amount')).toHaveCount(0);
  await expect(card(page, 'Активы')).toHaveText('1 000,00 ₽');
});

test('manual FX values a foreign account and preserves historical expense', async ({
  page,
}) => {
  await finance(page);
  await financeSection(page, 'Настройки финансов');
  await choose(
    page,
    page.getByRole('combobox', { name: 'Режим курсов' }),
    'Вручную',
  );
  const fx = form(page, 'Ручные курсы к RUB');
  await fill(page, fx.getByLabel('1 USD, RUB'), '100');
  await fill(page, fx.getByLabel('1 EUR, RUB'), '125');
  await fx
    .getByRole('button', { name: 'Сохранить курсы', exact: true })
    .click();
  await account(page, 'Euro account', '100', 'EUR');
  await expect(card(page, 'Активы')).toHaveText('12 500,00 ₽');
  await operation(page, {
    type: 'expense',
    title: 'Euro purchase',
    amount: '10',
    accountName: 'Euro account',
    currency: 'EUR',
    beforeSave: async (operation) => {
      const date = await operation
        .getByLabel('Дата', { exact: true })
        .inputValue();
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
    },
  });
  await expect(card(page, 'Расходы за всё время')).toHaveText('1 250,00 ₽');
  await financeSection(page, 'Настройки финансов');
  await fill(page, fx.getByLabel('1 EUR, RUB'), '150');
  await fx
    .getByRole('button', { name: 'Сохранить курсы', exact: true })
    .click();
  await expect(card(page, 'Активы')).toHaveText('13 500,00 ₽');
  await expect(card(page, 'Расходы за всё время')).toHaveText('1 250,00 ₽');
});

test('export/import restores finance together with other sections', async ({
  page,
}) => {
  await finance(page);
  await account(page, 'Backup account', '321.09');
  await page.getByRole('button', { name: 'Настройки', exact: true }).click();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Скачать резервную копию' }).click();
  const download = await downloading;
  const path = await download.path();
  await page.getByRole('button', { name: 'Финансы', exact: true }).click();
  await operation(page, {
    type: 'expense',
    title: 'After backup',
    amount: '10',
    accountName: 'Backup account',
  });
  await expect(card(page, 'Активы')).toHaveText('311,09 ₽');
  await page.getByRole('button', { name: 'Настройки', exact: true }).click();
  await page.locator('input[type="file"]').setInputFiles(path);
  await expect(
    page.getByText('Данные восстановлены', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Финансы', exact: true }).click();
  await expect(card(page, 'Активы')).toHaveText('321,09 ₽');
  await expect(row(page, 'After backup')).toHaveCount(0);
});

test('legacy records are preserved for review exactly once', async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('legacy-test-seeded')) {
      localStorage.setItem(
        'personal-os-2027',
        JSON.stringify({
          debts: [{ id: 'old-debt', name: 'Legacy', balance: 123 }],
          transactions: [
            { id: 'old-tx', title: 'Legacy transaction', amount: 10 },
          ],
        }),
      );
      localStorage.setItem('legacy-test-seeded', '1');
    }
  });
  await finance(page);
  await financeSection(page, 'Настройки финансов');
  await expect(
    page.getByRole('heading', { name: 'Миграция: требуется сверка (2)' }),
  ).toBeVisible();
  await expect(card(page, 'Долги')).toHaveText('0,00 ₽');
  await page.reload();
  await financeSection(page, 'Настройки финансов');
  await expect(
    page.getByRole('heading', { name: 'Миграция: требуется сверка (2)' }),
  ).toBeVisible();
});

test('production under a Pages path reloads offline and keeps unrelated caches', async ({
  page,
  context,
}) => {
  test.skip(
    process.env.PW_DEV_SERVER === '1',
    'Service worker проверяется в production: npm run verify; режим UI использует HMR.',
  );
  await page.goto('./');
  // Only test-created caches in this isolated browser context.
  await page.evaluate(() => caches.open('another-app-test-cache'));
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise((resolve) =>
        navigator.serviceWorker.addEventListener('controllerchange', resolve, {
          once: true,
        }),
      );
  });
  await finance(page);
  await account(page, 'Offline account', '42');
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Финансы 2.0' }),
  ).toBeVisible();
  await expect(card(page, 'Активы')).toHaveText('42,00 ₽');
  expect(await page.evaluate(() => caches.has('another-app-test-cache'))).toBe(
    true,
  );
  await context.setOffline(false);
});
