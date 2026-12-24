import { test, expect } from './fixtures';
import {
  choose,
  fill,
  reveal,
  newAccount,
  newOperation,
  financeSection,
} from './helpers';
import { mkdirSync } from 'node:fs';
const form = (page, name) =>
  page
    .locator('form')
    .filter({ has: page.getByRole('heading', { name, exact: true }) });
const stat = (page, name) =>
  page
    .locator('.finance-summary > div')
    .filter({ has: page.getByText(name, { exact: true }) })
    .locator('strong');
async function open(page) {
  await page.goto('./');
  await page.getByRole('button', { name: 'Финансы', exact: true }).click();
}
async function account(page) {
  await newAccount(page);
  const f = form(page, 'Добавить счёт');
  await fill(page, f.getByLabel('Название', { exact: true }), 'Основной');
  await fill(page, f.getByLabel('Начальный остаток'), '10000');
  await fill(page, f.getByLabel('Дата остатка'), '2026-01-01');
  await f.getByRole('button', { name: 'Создать', exact: true }).click();
  await expect(
    page.getByRole('article', { name: 'Счёт Основной' }),
  ).toBeVisible();
}
async function debt(page, name = 'Кредитка') {
  await financeSection(page, 'Долги и кредитки');
  await page
    .getByRole('button', { name: 'Добавить долг', exact: true })
    .click();
  const f = form(page, 'Добавить долг');
  await fill(page, f.getByLabel('Название', { exact: true }), name);
  await fill(page, f.getByLabel('Основной долг', { exact: true }), '1000');
  await fill(page, f.getByLabel('Дата остатка'), '2026-01-01');
  await fill(page, f.getByLabel('Кредитный лимит'), '2000');
  await f.getByRole('button', { name: 'Создать долг', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('status')).toContainText(
    'Долг сохранён',
  );
}
async function close(page) {
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Закрыть окно' })
    .click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}
async function accrual(page, label, amount) {
  const d = page.getByRole('dialog');
  await d.getByRole('button', { name: label, exact: true }).click();
  await fill(page, d.getByLabel('Сумма', { exact: true }), amount);
  await d.getByRole('button', { name: 'Сохранить операцию долга' }).click();
  await expect(d.getByRole('status')).toContainText('Операция сохранена');
}
test('statement, fees-first repayment, forecasts and deletion recalculate without duplicate expense', async ({
  page,
}) => {
  await open(page);
  await account(page);
  await debt(page);
  const dialog = page.getByRole('dialog');
  await dialog.evaluate((el) => (window.debtWindow = el));
  await accrual(page, 'Начислить проценты', '20');
  await accrual(page, 'Начислить комиссию', '5');
  await expect(stat(page, 'Расходы за всё время')).toHaveText('25,00 ₽');
  await dialog
    .getByRole('button', { name: 'Подтвердить платёж', exact: true })
    .click();
  await fill(page, dialog.getByLabel('Начало периода'), '2026-01-01');
  await fill(
    page,
    dialog.getByLabel('Дата платежа', { exact: true }),
    '2027-01-01',
  );
  await fill(page, dialog.getByLabel('Сумма по выписке'), '125');
  await dialog
    .getByRole('button', { name: 'Подтвердить обязательство' })
    .click();
  await expect(dialog.getByRole('status')).toContainText(
    'Обязательство подтверждено',
  );
  await expect(stat(page, 'Обязательства до 30 дней')).toHaveText('125,00 ₽');
  await dialog.getByRole('button', { name: 'Погасить', exact: true }).click();
  await choose(
    page,
    dialog.getByRole('combobox', { name: 'Счёт списания' }),
    'Основной · RUB',
  );
  await dialog
    .getByRole('button', { name: 'Оставшийся обязательный платёж' })
    .click();
  await expect(dialog.getByLabel('Комиссии', { exact: true })).toHaveValue('5');
  await expect(dialog.getByLabel('Проценты', { exact: true })).toHaveValue(
    '20',
  );
  await expect(dialog.getByLabel('Основной долг', { exact: true })).toHaveValue(
    '100',
  );
  await dialog.getByRole('button', { name: 'Сохранить погашение' }).click();
  await expect(dialog.getByRole('status')).toContainText('Погашение сохранено');
  expect(await dialog.evaluate((el) => el === window.debtWindow)).toBe(true);
  await expect(stat(page, 'Долги')).toHaveText('900,00 ₽');
  await expect(stat(page, 'Активы')).toHaveText('9 875,00 ₽');
  await expect(stat(page, 'Расходы за всё время')).toHaveText('25,00 ₽');
  await expect(stat(page, 'Денежный поток за всё время')).toHaveText(
    '-125,00 ₽',
  );
  await expect(stat(page, 'Обязательства до 30 дней')).toHaveText('0,00 ₽');
  await dialog.getByRole('button', { name: 'История', exact: true }).click();
  const row = dialog.getByRole('row').filter({
    has: page.getByRole('cell', { name: 'Погашение долга', exact: true }),
  });
  await row.getByRole('button', { name: 'Удалить' }).click();
  await dialog
    .getByRole('button', { name: 'Подтвердить удаление операции', exact: true })
    .click();
  await expect(stat(page, 'Долги')).toHaveText('1 025,00 ₽');
  await expect(stat(page, 'Обязательства до 30 дней')).toHaveText('125,00 ₽');
  await close(page);
  await page.reload();
  await expect(stat(page, 'Долги')).toHaveText('1 025,00 ₽');
});
for (const theme of ['dark', 'light'])
  test(`${theme}: compact debt list, details, archived history and keyboard fit screens`, async ({
    page,
  }) => {
    await open(page);
    await account(page);
    await debt(page, 'Первая кредитка');
    const dialog = page.getByRole('dialog');
    await close(page);
    await debt(page, 'Вторая кредитка');
    await close(page);
    if (theme === 'light')
      await page.getByRole('button', { name: 'Переключить тему' }).click();
    await page
      .getByRole('article', { name: 'Долг Вторая кредитка' })
      .getByRole('button', { name: 'Переместить долг Вторая кредитка' })
      .press('ArrowUp');
    await expect(page.locator('.debt-row').first()).toHaveAttribute(
      'aria-label',
      'Долг Вторая кредитка',
    );
    await page
      .getByRole('button', {
        name: 'Открыть долг Первая кредитка',
        exact: true,
      })
      .click();
    for (const width of [1440, 1024, 760, 480]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThanOrEqual(1);
      const box = await dialog.boundingBox();
      expect(box.x + box.width).toBeLessThanOrEqual(width - 10);
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    mkdirSync('.artifacts', { recursive: true });
    await page.screenshot({ path: `.artifacts/debt-details-${theme}.png` });
    await dialog.getByRole('button', { name: 'В архив', exact: true }).click();
    await dialog
      .getByRole('button', {
        name: 'Подтвердить архивирование долга',
        exact: true,
      })
      .click();
    await expect(
      dialog.getByRole('button', { name: 'Погасить', exact: true }),
    ).toHaveCount(0);
    await expect(stat(page, 'Долги')).toHaveText('2 000,00 ₽');
    await dialog
      .getByRole('button', { name: 'Восстановить', exact: true })
      .click();
    await dialog.getByRole('button', { name: 'Погасить', exact: true }).click();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(
      page.getByRole('button', {
        name: 'Открыть долг Первая кредитка',
        exact: true,
      }),
    ).toBeFocused();
  });
test('legacy USD backup migrates once, preserves native balances, asks for historical RUB and survives export', async ({
  page,
}) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Настройки', exact: true }).click();
  const app = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('personal-os-2027')),
  );
  const old = {
    version: 2,
    accounts: [
      {
        id: 'usd-account',
        name: 'Старый долларовый',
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
  await page.locator('input[type="file"]').setInputFiles({
    name: 'legacy.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({ format: 'personal-os-2', app, finance: old }),
    ),
  });
  await page.getByRole('button', { name: 'Финансы', exact: true }).click();
  await financeSection(page, 'Настройки финансов');
  await expect(
    page.getByRole('heading', {
      name: 'Историческая оценка в RUB: требуется сверка',
    }),
  ).toBeVisible();
  await expect(stat(page, 'Активы')).toHaveText('10 000,00 ₽');
  await financeSection(page, 'Счета');
  await expect(
    page.getByRole('article', { name: 'Счёт Старый долларовый' }),
  ).toContainText('100,00');
  await financeSection(page, 'Настройки финансов');
  const f = page.locator('form').filter({
    has: page.getByRole('button', { name: 'Подтвердить исторический курс' }),
  });
  await fill(page, f.locator('input[name="rate"]'), '90');
  await f
    .getByRole('button', { name: 'Подтвердить исторический курс' })
    .click();
  await expect(stat(page, 'Доходы за всё время')).toHaveText('9 000,00 ₽');
  await page.reload();
  await expect(stat(page, 'Доходы за всё время')).toHaveText('9 000,00 ₽');
  await financeSection(page, 'Настройки финансов');
  await expect(
    page.getByRole('heading', {
      name: 'Историческая оценка в RUB: требуется сверка',
    }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Настройки', exact: true }).click();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Скачать резервную копию' }).click();
  const download = await downloading;
  const buffer = await (await download.createReadStream()).toArray();
  const backup = JSON.parse(Buffer.concat(buffer).toString());
  expect(backup.finance.baseCurrency).toBe('RUB');
  expect(backup.finance.operations[0].usd).toBe(10000);
  expect(backup.finance.operations[0].rub).toBe(900000);
});

test('partial statement survives purchases, refunds, repayment edits and offline reload', async ({
  page,
  context,
}) => {
  await open(page);
  await account(page);
  await debt(page);
  const d = page.getByRole('dialog');
  await d
    .getByRole('button', { name: 'Подтвердить платёж', exact: true })
    .click();
  await fill(page, d.getByLabel('Начало периода'), '2026-01-01');
  await fill(page, d.getByLabel('Дата платежа', { exact: true }), '2027-01-01');
  await fill(page, d.getByLabel('Сумма по выписке'), '125');
  await d.getByRole('button', { name: 'Подтвердить обязательство' }).click();
  await expect(d.getByRole('status')).toContainText(
    'Обязательство подтверждено',
  );
  await accrual(page, 'Покупка по кредитке', '100');
  await accrual(page, 'Возврат на кредитку', '20');
  await expect(stat(page, 'Обязательства до 30 дней')).toHaveText('125,00 ₽');
  await d.getByRole('button', { name: 'Погасить', exact: true }).click();
  await choose(
    page,
    d.getByRole('combobox', { name: 'Счёт списания' }),
    'Основной · RUB',
  );
  await d
    .getByRole('button', { name: 'Оставшийся обязательный платёж' })
    .click();
  await fill(page, d.getByLabel('Сумма погашения, RUB', { exact: true }), '50');
  await d.getByRole('button', { name: 'Распределить автоматически' }).click();
  await d.getByRole('button', { name: 'Сохранить погашение' }).click();
  await expect(d.getByRole('status')).toContainText('Погашение сохранено');
  await expect(stat(page, 'Долги')).toHaveText('1 030,00 ₽');
  await expect(stat(page, 'Обязательства до 30 дней')).toHaveText('75,00 ₽');
  await d.getByRole('button', { name: 'История', exact: true }).click();
  await d
    .getByRole('row')
    .filter({
      has: page.getByRole('cell', { name: 'Погашение долга', exact: true }),
    })
    .getByRole('button', { name: 'Изменить' })
    .click();
  await fill(page, d.getByLabel('Сумма погашения, RUB', { exact: true }), '60');
  await d.getByRole('button', { name: 'Распределить автоматически' }).click();
  await d.getByRole('button', { name: 'Сохранить погашение' }).click();
  await expect(d.getByRole('status')).toContainText('Погашение сохранено');
  await expect(stat(page, 'Долги')).toHaveText('1 020,00 ₽');
  await expect(stat(page, 'Обязательства до 30 дней')).toHaveText('65,00 ₽');
  await expect(stat(page, 'Расходы за всё время')).toHaveText('80,00 ₽');
  await expect(stat(page, 'Денежный поток за всё время')).toHaveText(
    '-60,00 ₽',
  );
  await close(page);
  if (process.env.PW_DEV_SERVER !== '1') {
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller)
        await new Promise((resolve) =>
          navigator.serviceWorker.addEventListener(
            'controllerchange',
            resolve,
            { once: true },
          ),
        );
    });
    await context.setOffline(true);
  }
  await page.reload();
  await expect(stat(page, 'Обязательства до 30 дней')).toHaveText('65,00 ₽');
  await expect(stat(page, 'Денежный поток за всё время')).toHaveText(
    '-60,00 ₽',
  );
  await context.setOffline(false);
});
