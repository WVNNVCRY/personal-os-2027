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
const accountRow = (page, name) =>
  page.getByRole('article', { name: `Счёт ${name}`, exact: true });
const stat = (page, name) =>
  page
    .locator('.finance-summary > div')
    .filter({ has: page.getByText(name, { exact: true }) })
    .locator('strong');
async function open(page) {
  await page.goto('./');
  await page.getByRole('button', { name: 'Финансы', exact: true }).click();
}
async function account(page, name, balance = '10000', currency = 'RUB') {
  await newAccount(page);
  const f = form(page, 'Добавить счёт');
  await fill(page, f.getByLabel('Название', { exact: true }), name);
  await choose(
    page,
    f.getByRole('combobox', { name: 'Валюта', exact: true }),
    currency,
  );
  await fill(page, f.getByLabel('Начальный остаток'), balance);
  await fill(page, f.getByLabel('Дата остатка'), '2026-01-01');
  await f.getByRole('button', { name: 'Создать', exact: true }).click();
  await expect(accountRow(page, name)).toBeVisible();
}
async function details(page, name) {
  await accountRow(page, name)
    .getByRole('button', { name: `Открыть счёт ${name}`, exact: true })
    .click();
  return page.getByRole('dialog');
}
async function close(page) {
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Закрыть окно' })
    .click();
}
async function saved(page) {
  await expect(page.getByRole('dialog').getByRole('status')).toContainText(
    'Операция сохранена',
  );
}
test('account actions lock intent, explain unavailable actions, refund reduces expenses, help preserves unsaved fields', async ({
  page,
}) => {
  await open(page);
  await account(page, 'Основной');
  await accountRow(page, 'Основной')
    .getByRole('button', { name: 'Действия со счётом Основной', exact: true })
    .click();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(
    page.getByRole('menuitem', { name: 'Возврат покупки', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('Escape');
  const d = await details(page, 'Основной');
  await expect(
    d.getByRole('button', { name: 'Перевести', exact: true }),
  ).toBeDisabled();
  await expect(
    d.getByText('Добавьте второй активный счёт', { exact: true }),
  ).toBeVisible();
  await expect(
    d.getByRole('button', { name: 'Погасить долг', exact: true }),
  ).toBeDisabled();
  await d.getByRole('button', { name: 'Добавить расход', exact: true }).click();
  await expect(
    d.getByRole('combobox', { name: 'Тип', exact: true }),
  ).toBeDisabled();
  await expect(
    d.getByRole('combobox', { name: 'Счёт', exact: true }),
  ).toBeDisabled();
  await fill(page, d.getByLabel('Сумма', { exact: true }), '0');
  await d.getByRole('button', { name: 'Сохранить операцию' }).click();
  await expect(d.getByRole('alert')).toContainText('больше нуля');
  await fill(page, d.getByLabel('Сумма', { exact: true }), '250');
  await fill(page, d.getByLabel('Описание'), 'Тест покупки');
  await d
    .getByRole('button', { name: 'Как пользоваться этим действием' })
    .click();
  const help = page.getByRole('dialog', {
    name: 'Как пользоваться финансами',
    exact: true,
  });
  await expect(help.locator('details[open] summary')).toHaveText(
    'Добавить расход',
  );
  await expect(page.locator('.finance-dialog-backdrop[inert]')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(help).toHaveCount(0);
  await expect(d.getByLabel('Сумма', { exact: true })).toHaveValue('250');
  await expect(d.getByLabel('Описание')).toHaveValue('Тест покупки');
  await expect(
    d.getByRole('button', { name: 'Как пользоваться этим действием' }),
  ).toBeFocused();
  await d.getByRole('button', { name: 'Сохранить операцию' }).click();
  await saved(page);
  await d.getByRole('button', { name: 'Возврат покупки', exact: true }).click();
  await fill(page, d.getByLabel('Сумма', { exact: true }), '50');
  await d.getByRole('button', { name: 'Сохранить операцию' }).click();
  await saved(page);
  await expect(stat(page, 'Доходы за всё время')).toHaveText('0,00 ₽');
  await expect(stat(page, 'Расходы за всё время')).toHaveText('200,00 ₽');
  await expect(stat(page, 'Денежный поток за всё время')).toHaveText(
    '-200,00 ₽',
  );
  await d.getByRole('button', { name: 'Вся история' }).click();
  await expect(
    d.getByRole('row').filter({
      has: page.getByRole('cell', { name: 'Тест покупки', exact: false }),
    }),
  ).toContainText('−250,00 ₽');
});
test('incoming foreign transfer history shows actual receiving currency; editing type removes obsolete receiving account link', async ({
  page,
}) => {
  await open(page);
  await financeSection(page, 'Настройки финансов');
  await choose(
    page,
    page.getByRole('combobox', { name: 'Режим курсов' }),
    'Вручную',
  );
  const q = form(page, 'Ручные курсы к RUB');
  await fill(page, q.getByLabel('1 USD, RUB'), '90');
  await fill(page, q.getByLabel('1 EUR, RUB'), '100');
  await q.getByRole('button', { name: 'Сохранить курсы', exact: true }).click();
  await account(page, 'Доллары', '100', 'USD');
  await account(page, 'Рубли', '0');
  let d = await details(page, 'Доллары');
  await d.getByRole('button', { name: 'Перевести', exact: true }).click();
  await fill(page, d.getByLabel('Сумма', { exact: true }), '10');
  await choose(
    page,
    d.getByRole('combobox', { name: 'Счёт назначения' }),
    'Рубли · RUB',
  );
  await fill(page, d.getByLabel('Получено при переводе'), '890');
  await d.getByRole('button', { name: 'Сохранить операцию' }).click();
  await saved(page);
  await close(page);
  d = await details(page, 'Рубли');
  await d.getByRole('button', { name: 'Вся история' }).click();
  const row = d
    .getByRole('row')
    .filter({ has: page.getByRole('cell', { name: 'Перевод', exact: true }) });
  await expect(row).toContainText('+890,00 ₽');
  await expect(row).toContainText('Доллары → Рубли');
  await row.getByRole('button', { name: 'Изменить', exact: true }).click();
  await choose(
    page,
    d.getByRole('combobox', { name: 'Тип', exact: true }),
    'Расход',
  );
  await d.getByRole('button', { name: 'Сохранить операцию' }).click();
  await saved(page);
  await expect(
    d.getByRole('cell', { name: 'Расход', exact: true }),
  ).toHaveCount(0);
});
test('repayment from account uses common fees-first form and statement without duplicate expense', async ({
  page,
}) => {
  await open(page);
  await account(page, 'Основной');
  await financeSection(page, 'Долги и кредитки');
  await page
    .getByRole('button', { name: 'Добавить долг', exact: true })
    .click();
  let d = page.getByRole('dialog');
  await fill(page, d.getByLabel('Название', { exact: true }), 'Кредитка');
  await fill(page, d.getByLabel('Основной долг', { exact: true }), '1000');
  await fill(page, d.getByLabel('Дата остатка'), '2026-01-01');
  await d.getByRole('button', { name: 'Создать долг', exact: true }).click();
  for (const [label, amount] of [
    ['Начислить проценты', '20'],
    ['Начислить комиссию', '5'],
  ]) {
    await d.getByRole('button', { name: label, exact: true }).click();
    await fill(page, d.getByLabel('Сумма', { exact: true }), amount);
    await d.getByRole('button', { name: 'Сохранить операцию долга' }).click();
    await expect(d.getByRole('status')).toContainText('Операция сохранена');
  }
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
  await close(page);
  await financeSection(page, 'Счета');
  d = await details(page, 'Основной');
  await d.getByRole('button', { name: 'Погасить долг', exact: true }).click();
  await choose(
    page,
    d.getByRole('combobox', { name: 'Долг', exact: true }),
    'Кредитка · RUB',
  );
  await expect(
    d.getByRole('combobox', { name: 'Счёт списания' }),
  ).toBeDisabled();
  await fill(
    page,
    d.getByLabel('Сумма погашения, RUB', { exact: true }),
    '125',
  );
  await expect(d.getByLabel('Комиссии', { exact: true })).toHaveValue('5');
  await expect(d.getByLabel('Проценты', { exact: true })).toHaveValue('20');
  await expect(d.getByLabel('Основной долг', { exact: true })).toHaveValue(
    '100',
  );
  await d.getByRole('button', { name: 'Сохранить погашение' }).click();
  await saved(page);
  await expect(stat(page, 'Долги')).toHaveText('900,00 ₽');
  await expect(stat(page, 'Активы')).toHaveText('9 875,00 ₽');
  await expect(stat(page, 'Расходы за всё время')).toHaveText('25,00 ₽');
  await expect(stat(page, 'Денежный поток за всё время')).toHaveText(
    '-125,00 ₽',
  );
  await expect(stat(page, 'Обязательства до 30 дней')).toHaveText('0,00 ₽');
});
for (const theme of ['dark', 'light'])
  test(`${theme}: full guide opens offline and fits screens; closing nested help restores modal focus`, async ({
    page,
    context,
  }) => {
    await open(page);
    await account(page, 'Проверка');
    if (theme === 'light')
      await page.getByRole('button', { name: 'Переключить тему' }).click();
    await page
      .getByRole('button', { name: 'Как пользоваться финансами', exact: true })
      .click();
    let help = page.getByRole('dialog');
    for (const name of [
      'С чего начать',
      'Действия со счетами',
      'Долги и кредитки',
      'Как читать показатели',
      'Валюты и курсы',
      'Как исправить ошибку',
      'Хранение и резервные копии',
    ]) {
      await help
        .getByRole('navigation')
        .getByRole('button', { name, exact: true })
        .click();
      await expect(
        help.getByRole('heading', { name, exact: true }),
      ).toBeVisible();
    }
    await help
      .getByRole('navigation')
      .getByRole('button', { name: 'Действия со счетами', exact: true })
      .click();
    await expect(help.locator('summary')).toHaveCount(11);
    await help
      .getByRole('navigation')
      .getByRole('button', { name: 'Хранение и резервные копии', exact: true })
      .focus();
    await page.keyboard.press('Tab');
    await expect(help.locator('summary').first()).toBeFocused();
    await help.locator('summary').last().focus();
    await page.keyboard.press('Tab');
    await expect(
      help.getByRole('button', { name: 'Закрыть окно' }),
    ).toBeFocused();
    for (const width of [1440, 1024, 760, 480]) {
      await page.setViewportSize({ width, height: 1000 });
      expect(
        await help.evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThanOrEqual(1);
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    mkdirSync('.artifacts', { recursive: true });
    await page.screenshot({ path: `.artifacts/finance-help-${theme}.png` });
    await page.keyboard.press('Escape');
    await expect(
      page.getByRole('button', {
        name: 'Как пользоваться финансами',
        exact: true,
      }),
    ).toBeFocused();
    const d = await details(page, 'Проверка');
    await d
      .getByRole('button', { name: 'Сверить остаток', exact: true })
      .click();
    await fill(page, d.getByLabel('Фактический остаток'), '9999');
    await d
      .getByRole('button', { name: 'Как пользоваться этим действием' })
      .click();
    help = page.getByRole('dialog', {
      name: 'Как пользоваться финансами',
      exact: true,
    });
    await expect(help.locator('details[open] summary')).toHaveText(
      'Сверить остаток',
    );
    await help.getByRole('button', { name: 'Закрыть окно' }).click();
    await expect(d.getByLabel('Фактический остаток')).toHaveValue('9999');
    await close(page);
    if (process.env.PW_DEV_SERVER !== '1') {
      await page.evaluate(async () => {
        await navigator.serviceWorker.ready;
        if (!navigator.serviceWorker.controller)
          await new Promise((r) =>
            navigator.serviceWorker.addEventListener('controllerchange', r, {
              once: true,
            }),
          );
      });
      await context.setOffline(true);
      await page.reload();
    }
    await page
      .getByRole('button', { name: 'Как пользоваться финансами', exact: true })
      .click();
    await expect(
      page
        .getByRole('dialog')
        .getByRole('heading', { name: 'С чего начать', exact: true }),
    ).toBeVisible();
    await context.setOffline(false);
  });
