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
const metric = (page, name) =>
  page
    .locator('.finance-summary > div')
    .filter({ has: page.getByText(name, { exact: true }) })
    .locator('strong');
async function open(page) {
  await page.goto('./');
  await page.getByRole('button', { name: 'Финансы', exact: true }).click();
}
async function close(page) {
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Закрыть окно' })
    .click();
}
async function account(page, balance = '10000') {
  await newAccount(page);
  const f = page.locator('#account-create-form');
  await fill(page, f.getByLabel('Название', { exact: true }), 'Основной');
  await fill(page, f.getByLabel('Начальный остаток'), balance);
  await fill(page, f.getByLabel('Дата остатка'), '2026-01-01');
  await f.getByRole('button', { name: 'Создать', exact: true }).click();
  await expect(
    page.getByRole('article', { name: 'Счёт Основной' }),
  ).toBeVisible();
}
async function create(
  page,
  {
    name = 'Кредитка',
    type = 'Кредитка',
    balance = '1000',
    interest = '0',
    fees = '0',
    currency = 'RUB',
  } = {},
) {
  await financeSection(page, 'Долги и кредитки');
  await page
    .getByRole('button', { name: 'Добавить долг', exact: true })
    .click();
  const d = page.getByRole('dialog');
  await fill(page, d.getByLabel('Название', { exact: true }), name);
  await choose(page, d.getByRole('combobox', { name: 'Тип долга' }), type);
  await choose(
    page,
    d.getByRole('combobox', { name: 'Валюта', exact: true }),
    currency,
  );
  await fill(page, d.getByLabel('Основной долг', { exact: true }), balance);
  await fill(page, d.getByLabel('Начальные проценты'), interest);
  await fill(page, d.getByLabel('Начальные комиссии'), fees);
  await fill(page, d.getByLabel('Дата остатка'), '2026-01-01');
  await d.getByRole('button', { name: 'Создать долг', exact: true }).click();
  await expect(d.getByRole('status')).toContainText('Долг сохранён');
  return d;
}
async function operation(page, label, amount) {
  const d = page.getByRole('dialog');
  await d.getByRole('button', { name: label, exact: true }).click();
  await fill(page, d.getByLabel('Сумма', { exact: true }), amount);
  await d.getByRole('button', { name: 'Сохранить операцию долга' }).click();
  await expect(d.getByRole('status')).toContainText('Операция сохранена');
}
async function pay(page, amount, cash) {
  const d = page.getByRole('dialog');
  await d.getByRole('button', { name: 'Погасить', exact: true }).click();
  await choose(
    page,
    d.getByRole('combobox', { name: 'Счёт списания' }),
    'Основной · RUB',
  );
  await fill(page, d.getByLabel(/Сумма погашения,/), amount);
  if (cash)
    await fill(page, d.getByLabel('Списываемая сумма', { exact: true }), cash);
  await d.getByRole('button', { name: 'Сохранить погашение' }).click();
  await expect(d.getByRole('status')).toContainText('Погашение сохранено');
}
const repaymentRow = (page) =>
  page
    .getByRole('dialog')
    .getByRole('row')
    .filter({
      has: page.getByRole('cell', { name: 'Погашение долга', exact: true }),
    });
test('card actions distinguish purchase, refund, expense and cash; loans have no card actions and empty debt is deletable', async ({
  page,
}) => {
  await open(page);
  let d = await create(page, { balance: '0' });
  await expect(
    d.getByRole('button', { name: 'Погасить', exact: true }),
  ).toBeDisabled();
  await expect(
    d.getByRole('button', { name: 'Возврат на кредитку', exact: true }),
  ).toBeDisabled();
  await expect(d.getByText('Лимит не указан', { exact: true })).toBeVisible();
  await operation(page, 'Покупка по кредитке', '100');
  await expect(metric(page, 'Расходы за всё время')).toHaveText('100,00 ₽');
  await expect(metric(page, 'Денежный поток за всё время')).toHaveText(
    '0,00 ₽',
  );
  await expect(
    d.getByRole('button', { name: 'Погасить', exact: true }),
  ).toBeDisabled();
  await expect(
    d.getByText('Добавьте активный счёт списания', { exact: true }),
  ).toBeVisible();
  await operation(page, 'Возврат на кредитку', '20');
  await d
    .getByRole('button', { name: 'Возврат на кредитку', exact: true })
    .click();
  await fill(page, d.getByLabel('Сумма', { exact: true }), '81');
  await d.getByRole('button', { name: 'Сохранить операцию долга' }).click();
  await expect(d.getByRole('alert')).toContainText('превышает основной долг');
  await expect(d.getByLabel('Сумма', { exact: true })).toHaveValue('81');
  await d.getByRole('button', { name: 'Назад', exact: true }).click();
  await close(page);
  await account(page, '100');
  await financeSection(page, 'Долги и кредитки');
  await financeSection(page, 'Долги и кредитки');
  await page
    .getByRole('button', { name: 'Открыть долг Кредитка', exact: true })
    .click();
  await operation(page, 'Начислить комиссию', '5');
  await pay(page, '85');
  await expect(metric(page, 'Долги')).toHaveText('0,00 ₽');
  await expect(metric(page, 'Расходы за всё время')).toHaveText('85,00 ₽');
  await expect(metric(page, 'Денежный поток за всё время')).toHaveText(
    '-85,00 ₽',
  );
  await expect(
    d.getByRole('button', { name: 'Погасить', exact: true }),
  ).toBeDisabled();
  await expect(
    d.getByRole('button', { name: 'Возврат на кредитку', exact: true }),
  ).toBeDisabled();
  await close(page);
  for (const type of ['Кредит', 'Личный долг']) {
    d = await create(page, { name: type, type, balance: '0' });
    await expect(
      d.getByRole('button', { name: 'Покупка по кредитке', exact: true }),
    ).toHaveCount(0);
    await expect(
      d.getByRole('button', { name: 'Возврат на кредитку', exact: true }),
    ).toHaveCount(0);
    await d.getByRole('button', { name: 'Удалить', exact: true }).click();
    await d.getByRole('button', { name: 'Удалить долг', exact: true }).click();
    await expect(
      page.getByRole('article', { name: `Долг ${type}`, exact: true }),
    ).toHaveCount(0);
  }
});
test('initial components and their preview remain neutral, contextual help retains edits and replay rejects an invalid correction', async ({
  page,
}) => {
  await open(page);
  await account(page);
  const d = await create(page, { interest: '10', fees: '2' });
  await expect(metric(page, 'Расходы за всё время')).toHaveText('0,00 ₽');
  await d
    .getByRole('button', { name: 'Исправить начальный остаток', exact: true })
    .click();
  await fill(page, d.getByLabel('Основной долг', { exact: true }), '900');
  await fill(page, d.getByLabel('Начальные проценты'), '20');
  await fill(page, d.getByLabel('Начальные комиссии'), '3');
  await expect(d.getByText(/Предварительный текущий долг/)).toContainText(
    '923,00',
  );
  await d
    .getByRole('button', { name: 'Как пользоваться этим действием' })
    .click();
  let help = page.getByRole('dialog', {
    name: 'Как пользоваться финансами',
    exact: true,
  });
  await expect(help.locator('details[open] summary')).toHaveText(
    'Исправить начальный остаток',
  );
  await page.keyboard.press('Escape');
  await expect(d.getByLabel('Основной долг', { exact: true })).toHaveValue(
    '900',
  );
  await d
    .getByRole('button', { name: 'Исправить начальный долг', exact: true })
    .click();
  await expect(d.getByRole('status')).toContainText(
    'Начальное состояние исправлено',
  );
  await expect(metric(page, 'Долги')).toHaveText('923,00 ₽');
  await expect(metric(page, 'Расходы за всё время')).toHaveText('0,00 ₽');
  await pay(page, '23');
  await d
    .getByRole('button', { name: 'Исправить начальный остаток', exact: true })
    .click();
  await fill(page, d.getByLabel('Начальные проценты'), '0');
  await fill(page, d.getByLabel('Начальные комиссии'), '0');
  await expect(d.getByText(/уже внесённые погашения/)).toBeVisible();
  await d
    .getByRole('button', { name: 'Исправить начальный долг', exact: true })
    .click();
  await expect(d.getByRole('alert')).toContainText(
    'отрицательную задолженность',
  );
  await expect(metric(page, 'Долги')).toHaveText('900,00 ₽');
  await d.getByRole('button', { name: 'Назад', exact: true }).click();
  await d.getByRole('button', { name: 'История', exact: true }).click();
  await d
    .getByRole('row')
    .filter({
      has: page.getByRole('cell', {
        name: 'Начальное состояние долга',
        exact: true,
      }),
    })
    .getByRole('button', { name: 'Удалить', exact: true })
    .click();
  await d
    .getByRole('button', { name: 'Подтвердить удаление операции' })
    .click();
  await expect(d.getByRole('alert')).toContainText(
    'отрицательную задолженность',
  );
  await d.getByRole('button', { name: 'Отмена', exact: true }).click();
  await expect(
    d.getByRole('heading', { name: 'История долга', exact: true }),
  ).toBeVisible();
  await expect(d.getByRole('alert')).toHaveCount(0);
});
test('statement edits, linked-period guards, archive confirmation and deletion replay preserve real balances', async ({
  page,
}) => {
  await open(page);
  await account(page);
  const d = await create(page);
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
  await pay(page, '50');
  await expect(metric(page, 'Обязательства до 30 дней')).toHaveText('75,00 ₽');
  for (const width of [1024, 760, 480]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(
      await d.evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
  }
  mkdirSync('.artifacts', { recursive: true });
  await page.screenshot({ path: '.artifacts/debt-period-narrow.png' });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await expect(
    d.getByRole('button', { name: 'Удалить период', exact: true }),
  ).toBeDisabled();
  await d.getByRole('button', { name: 'Изменить период' }).click();
  await fill(page, d.getByLabel('Сумма по выписке'), '100');
  await d.getByRole('button', { name: 'Подтвердить обязательство' }).click();
  await expect(d.getByRole('status')).toContainText(
    'Обязательство подтверждено',
  );
  await expect(metric(page, 'Обязательства до 30 дней')).toHaveText('50,00 ₽');
  await d.getByRole('button', { name: 'В архив', exact: true }).click();
  await expect(d.getByText(/Архив не означает погашение/)).toBeVisible();
  await d.getByRole('button', { name: 'Отмена', exact: true }).click();
  await expect(
    d.getByRole('button', { name: 'Погасить', exact: true }),
  ).toBeVisible();
  await d.getByRole('button', { name: 'В архив', exact: true }).click();
  await d
    .getByRole('button', { name: 'Подтвердить архивирование долга' })
    .click();
  await expect(d.getByRole('status')).toContainText('Статус долга обновлён');
  await expect(
    d.getByRole('button', { name: 'Погасить', exact: true }),
  ).toHaveCount(0);
  await expect(metric(page, 'Долги')).toHaveText('950,00 ₽');
  await expect(metric(page, 'Обязательства до 30 дней')).toHaveText('50,00 ₽');
  await d.getByRole('button', { name: 'Восстановить', exact: true }).click();
  await expect(d.getByRole('status')).toContainText('Статус долга обновлён');
  await d.getByRole('button', { name: 'История', exact: true }).click();
  await repaymentRow(page)
    .getByRole('button', { name: 'Удалить', exact: true })
    .click();
  await d.getByRole('button', { name: 'Отмена', exact: true }).click();
  await expect(repaymentRow(page)).toBeVisible();
  await repaymentRow(page)
    .getByRole('button', { name: 'Удалить', exact: true })
    .click();
  await d
    .getByRole('button', { name: 'Подтвердить удаление операции' })
    .click();
  await expect(d.getByRole('status')).toContainText('Операция удалена');
  await expect(metric(page, 'Долги')).toHaveText('1 000,00 ₽');
  await expect(metric(page, 'Активы')).toHaveText('10 000,00 ₽');
  await expect(metric(page, 'Обязательства до 30 дней')).toHaveText('100,00 ₽');
  await d.getByRole('button', { name: 'Назад', exact: true }).click();
  await d.getByRole('button', { name: 'Удалить период', exact: true }).click();
  await d.getByRole('button', { name: 'Подтвердить удаление периода' }).click();
  await expect(d.getByRole('status')).toContainText('Период удалён');
  await expect(metric(page, 'Обязательства до 30 дней')).toHaveText('0,00 ₽');
});
test('foreign repayment history shows signed debt, all components, source cash and frozen RUB after metadata edits', async ({
  page,
}) => {
  await open(page);
  await financeSection(page, 'Настройки финансов');
  await choose(
    page,
    page.getByRole('combobox', { name: 'Режим курсов' }),
    'Вручную',
  );
  const f = page.locator('form').filter({
    has: page.getByRole('heading', {
      name: 'Ручные курсы к RUB',
      exact: true,
    }),
  });
  await fill(page, f.getByLabel('1 USD, RUB'), '90');
  await fill(page, f.getByLabel('1 EUR, RUB'), '100');
  await f.getByRole('button', { name: 'Сохранить курсы', exact: true }).click();
  await account(page);
  const d = await create(page, {
    currency: 'USD',
    balance: '10',
    interest: '2',
    fees: '1',
  });
  await operation(page, 'Покупка по кредитке', '2');
  await operation(page, 'Начислить комиссию', '1');
  await pay(page, '6', '555');
  await expect(metric(page, 'Расходы за всё время')).toHaveText('270,00 ₽');
  await expect(metric(page, 'Денежный поток за всё время')).toHaveText(
    '-555,00 ₽',
  );
  await close(page);
  await financeSection(page, 'Настройки финансов');
  await fill(page, f.getByLabel('1 USD, RUB'), '100');
  await f.getByRole('button', { name: 'Сохранить курсы', exact: true }).click();
  await financeSection(page, 'Долги и кредитки');
  await page
    .getByRole('button', { name: 'Открыть долг Кредитка', exact: true })
    .click();
  await d.getByRole('button', { name: 'История', exact: true }).click();
  let row = repaymentRow(page);
  await expect(row).toContainText('−6,00');
  await expect(row).toContainText('555,00');
  await expect(row).toContainText('540,00');
  await expect(row).toContainText('Основной 2,00');
  await row.getByRole('button', { name: 'Изменить', exact: true }).click();
  await fill(page, d.getByLabel('Описание'), 'Уточнённое погашение');
  await d.getByRole('button', { name: 'Сохранить погашение' }).click();
  await expect(d.getByRole('status')).toContainText('Погашение сохранено');
  await d.getByRole('button', { name: 'История', exact: true }).click();
  row = d.getByRole('row').filter({
    has: page.getByRole('cell', {
      name: 'Уточнённое погашение',
      exact: true,
    }),
  });
  await expect(row).toContainText('555,00');
  await expect(row).toContainText('540,00');
  await expect(metric(page, 'Денежный поток за всё время')).toHaveText(
    '-555,00 ₽',
  );
});
for (const theme of ['dark', 'light'])
  test(`${theme}: debt guide explains each action, works offline and keyboard skips unavailable items`, async ({
    page,
    context,
  }) => {
    await open(page);
    await create(page, { name: 'Пустая', type: 'Кредит', balance: '0' });
    await close(page);
    if (theme === 'light')
      await page.getByRole('button', { name: 'Переключить тему' }).click();
    await page
      .getByRole('button', { name: 'Действия с долгом Пустая', exact: true })
      .click();
    await expect(
      page.getByRole('menuitem', { name: 'Начислить проценты', exact: true }),
    ).toBeFocused();
    await page.keyboard.press('Escape');
    await page
      .getByRole('button', { name: 'Открыть долг Пустая', exact: true })
      .click();
    const d = page.getByRole('dialog');
    await d
      .getByRole('button', { name: 'Начислить проценты', exact: true })
      .click();
    await fill(page, d.getByLabel('Сумма', { exact: true }), '7');
    await d
      .getByRole('button', { name: 'Как пользоваться этим действием' })
      .click();
    let help = page.getByRole('dialog', {
      name: 'Как пользоваться финансами',
      exact: true,
    });
    await expect(help.locator('details[open] summary')).toHaveText(
      'Начислить проценты',
    );
    await help
      .getByRole('navigation')
      .getByRole('button', { name: 'Долги и кредитки', exact: true })
      .click();
    await expect(help.locator('summary')).toHaveCount(15);
    for (const width of [1440, 1024, 760, 480]) {
      await page.setViewportSize({ width, height: 1000 });
      expect(
        await help.evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThanOrEqual(1);
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    mkdirSync('.artifacts', { recursive: true });
    await page.screenshot({ path: `.artifacts/debt-guide-${theme}.png` });
    await page.keyboard.press('Escape');
    await expect(d.getByLabel('Сумма', { exact: true })).toHaveValue('7');
    await expect(
      d.getByRole('button', { name: 'Как пользоваться этим действием' }),
    ).toBeFocused();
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
    help = page.getByRole('dialog');
    await help
      .getByRole('navigation')
      .getByRole('button', { name: 'Долги и кредитки', exact: true })
      .click();
    await expect(help.locator('summary')).toHaveCount(15);
    await context.setOffline(false);
  });
test('failed debt write keeps its values and a double retry creates one factual accrual', async ({
  page,
}) => {
  await open(page);
  const d = await create(page);
  await d
    .getByRole('button', { name: 'Начислить комиссию', exact: true })
    .click();
  await fill(page, d.getByLabel('Сумма', { exact: true }), '7');
  await fill(page, d.getByLabel('Описание'), 'Проверка записи долга');
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    window.restoreDebtPut = () => (IDBObjectStore.prototype.put = original);
    IDBObjectStore.prototype.put = function (value, ...args) {
      if (
        value?.data?.operations?.some(
          (o) => o.title === 'Проверка записи долга',
        )
      )
        throw Error('Тест: запись долга отклонена');
      return original.call(this, value, ...args);
    };
  });
  await d.getByRole('button', { name: 'Сохранить операцию долга' }).click();
  await expect(d.getByRole('alert')).toContainText('запись долга отклонена');
  await expect(d.getByLabel('Сумма', { exact: true })).toHaveValue('7');
  await expect(metric(page, 'Расходы за всё время')).toHaveText('0,00 ₽');
  await page.evaluate(() => window.restoreDebtPut());
  await d
    .getByRole('button', { name: 'Сохранить операцию долга' })
    .evaluate((el) => {
      el.click();
      el.click();
    });
  await expect(d.getByRole('status')).toContainText('Операция сохранена');
  await expect(metric(page, 'Расходы за всё время')).toHaveText('7,00 ₽');
  await d.getByRole('button', { name: 'История', exact: true }).click();
  await expect(
    d.getByRole('cell', { name: 'Проверка записи долга', exact: true }),
  ).toHaveCount(1);
});
