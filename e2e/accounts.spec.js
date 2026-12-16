import { test, expect } from './fixtures';
import { choose } from './helpers';
import { mkdirSync } from 'node:fs';
const form = (page, name) =>
  page
    .locator('form')
    .filter({ has: page.getByRole('heading', { name, exact: true }) });
const card = (page, name) =>
  page.getByRole('article', { name: `Счёт ${name}`, exact: true });
async function open(page) {
  await page.goto('./');
  await page.getByRole('button', { name: 'Финансы', exact: true }).click();
}
async function account(page, name, balance = '100') {
  const f = form(page, 'Добавить счёт');
  await f.getByLabel('Название', { exact: true }).fill(name);
  await choose(
    page,
    f.getByRole('combobox', { name: 'Валюта', exact: true }),
    'USD',
  );
  await f.getByLabel('Начальный остаток').fill(balance);
  await f.getByLabel('Дата остатка').fill('2026-01-01');
  await f.getByRole('button', { name: 'Создать', exact: true }).click();
  await expect(card(page, name)).toBeVisible();
}
const summary = (page, name) =>
  page
    .locator('.finance-summary > div')
    .filter({ has: page.getByText(name, { exact: true }) })
    .locator('strong');
test('account edit, colors, privacy, drag order, archive and export/import persist', async ({
  page,
}) => {
  await open(page);
  await account(page, 'Основная');
  await account(page, 'Запасная', '0');
  await card(page, 'Основная')
    .getByRole('button', { name: 'Редактировать', exact: true })
    .click();
  const edit = form(page, 'Редактировать счёт');
  await edit.getByLabel('Название', { exact: true }).fill('Переименованная');
  await expect(
    edit.getByRole('combobox', { name: 'Валюта', exact: true }),
  ).toBeDisabled();
  await choose(
    page,
    edit.getByRole('combobox', { name: 'Цвет', exact: true }),
    'Зелёный',
  );
  await choose(
    page,
    edit.getByRole('combobox', { name: 'Значок', exact: true }),
    '🐷',
  );
  await edit
    .getByRole('button', { name: 'Сохранить счёт', exact: true })
    .click();
  await expect(card(page, 'Переименованная')).toContainText('🐷');
  await expect(
    card(page, 'Переименованная').locator('.account-balance'),
  ).toContainText('100,00');
  await card(page, 'Запасная')
    .getByRole('button', { name: 'Переместить Запасная' })
    .dragTo(card(page, 'Переименованная'), {
      targetPosition: { x: 30, y: 30 },
    });
  await expect(page.locator('.account-card').first()).toHaveAttribute(
    'aria-label',
    'Счёт Запасная',
  );
  await card(page, 'Запасная')
    .getByRole('button', { name: 'Переместить Запасная' })
    .press('ArrowDown');
  await expect(page.locator('.account-card').first()).toHaveAttribute(
    'aria-label',
    'Счёт Переименованная',
  );
  await page.getByRole('button', { name: 'Скрыть суммы' }).click();
  await expect(
    card(page, 'Переименованная').locator('.account-balance'),
  ).toHaveText('••••••');
  await expect(summary(page, 'Активы')).toHaveText('••••••');
  await page.reload();
  await expect(summary(page, 'Активы')).toHaveText('••••••');
  await page.getByRole('button', { name: 'Показать суммы' }).click();
  await card(page, 'Переименованная')
    .getByRole('button', { name: 'В архив', exact: true })
    .click();
  await expect(card(page, 'Переименованная')).toHaveCount(0);
  await expect(summary(page, 'Активы')).toHaveText('$100.00');
  await choose(
    page,
    page.getByRole('combobox', { name: 'Статус счетов' }),
    'Архив',
  );
  await card(page, 'Переименованная')
    .getByRole('button', { name: 'Восстановить', exact: true })
    .click();
  await choose(
    page,
    page.getByRole('combobox', { name: 'Статус счетов' }),
    'Активные',
  );
  await page.getByRole('button', { name: 'Настройки', exact: true }).click();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Скачать резервную копию' }).click();
  const download = await downloading;
  await page.locator('input[type="file"]').setInputFiles(await download.path());
  await page.getByRole('button', { name: 'Финансы', exact: true }).click();
  await expect(card(page, 'Переименованная')).toContainText('🐷');
  await expect(page.locator('.account-card').first()).toHaveAttribute(
    'aria-label',
    'Счёт Переименованная',
  );
});
test('quick operations, overdraft, reconciliation and replacement update one ledger', async ({
  page,
}) => {
  await open(page);
  await account(page, 'Основная');
  await account(page, 'Вторая', '0');
  await card(page, 'Основная')
    .getByRole('button', { name: 'Списать', exact: true })
    .click();
  let f = form(page, 'Новая операция');
  await expect(
    f.getByRole('combobox', { name: 'Счёт', exact: true }),
  ).toHaveText('Основная · USD');
  await expect(
    f.getByRole('combobox', { name: 'Счёт назначения', exact: true }),
  ).toHaveCount(0);
  await f.getByLabel('Описание').fill('Покупка');
  await f.getByLabel('Сумма', { exact: true }).fill('101');
  await f.getByRole('button', { name: 'Сохранить операцию' }).click();
  await expect(page.getByRole('alert')).toContainText('Недостаточно средств');
  await f.getByLabel('Сумма', { exact: true }).fill('10,50');
  await f.getByRole('button', { name: 'Сохранить операцию' }).click();
  await expect(summary(page, 'Активы')).toHaveText('$89.50');
  await card(page, 'Основная')
    .getByRole('button', { name: 'Перевести', exact: true })
    .click();
  f = form(page, 'Новая операция');
  await choose(
    page,
    f.getByRole('combobox', { name: 'Счёт назначения', exact: true }),
    'Вторая',
  );
  await f.getByLabel('Сумма', { exact: true }).fill('20');
  await f.getByRole('button', { name: 'Подставить сумму по курсу' }).click();
  await expect(f.getByLabel('Получено при переводе')).toHaveValue('20.00');
  await f.getByRole('button', { name: 'Сохранить операцию' }).click();
  await expect(
    card(page, 'Основная').locator('.account-balance'),
  ).toContainText('69,50');
  await expect(card(page, 'Вторая').locator('.account-balance')).toContainText(
    '20,00',
  );
  await expect(summary(page, 'Расходы за всё время')).toHaveText('$10.50');
  await card(page, 'Основная')
    .getByRole('button', { name: 'Сверить остаток', exact: true })
    .click();
  const check = page.locator('form').filter({
    has: page.getByRole('heading', { name: 'Сверить остаток: Основная' }),
  });
  await check.getByLabel('Фактический остаток').fill('68.50');
  await check.getByLabel('Причина корректировки').fill('Неизвестная комиссия');
  await check.getByRole('button', { name: 'Внести корректировку' }).click();
  await expect(summary(page, 'Активы')).toHaveText('$88.50');
  await expect(summary(page, 'Расходы за всё время')).toHaveText('$10.50');
  await expect(card(page, 'Основная')).toContainText('Сверено');
  const row = page.getByRole('row').filter({
    has: page.getByRole('cell', {
      name: 'Неизвестная комиссия',
      exact: true,
    }),
  });
  await row.getByRole('button', { name: 'Изменить' }).click();
  const edit = form(page, 'Редактировать операцию');
  await choose(
    page,
    edit.getByRole('combobox', { name: 'Тип', exact: true }),
    'Расход',
  );
  await edit.getByRole('button', { name: 'Сохранить операцию' }).click();
  await expect(summary(page, 'Активы')).toHaveText('$88.50');
  await expect(summary(page, 'Расходы за всё время')).toHaveText('$11.50');
  await expect(card(page, 'Основная')).toContainText(
    'Требует повторной сверки',
  );
  await row.getByRole('button', { name: 'Удалить' }).click();
  await expect(summary(page, 'Активы')).toHaveText('$89.50');
  await card(page, 'Вторая')
    .getByRole('button', { name: 'Операции', exact: true })
    .click();
  await expect(
    page.getByRole('combobox', { name: 'Счёт в журнале' }),
  ).toHaveText('Вторая · USD');
  await expect(
    page.getByRole('row').filter({
      has: page.getByRole('cell', { name: 'Покупка', exact: true }),
    }),
  ).toHaveCount(0);
});
for (const theme of ['dark', 'light'])
  test(`${theme}: account cards fit desktop and narrow screen`, async ({
    page,
  }) => {
    await open(page);
    await account(
      page,
      'Карта для ежедневных расходов с длинным названием',
      '123456789.99',
    );
    await account(page, 'Накопления', '500');
    if (theme === 'light')
      await page.getByRole('button', { name: 'Переключить тему' }).click();
    for (const width of [1440, 1024, 760]) {
      await page.setViewportSize({ width, height: 1100 });
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        ),
      ).toBeLessThanOrEqual(1);
    }
    await page.setViewportSize({ width: 1440, height: 1100 });
    await page.locator('.accounts-section').scrollIntoViewIfNeeded();
    mkdirSync('.artifacts', { recursive: true });
    await page.screenshot({ path: `.artifacts/accounts-${theme}.png` });
  });

test('opening correction preview, empty-account currency, deletion and offline privacy', async ({
  page,
  context,
}) => {
  await open(page);
  await account(page, 'Проверка');
  await card(page, 'Проверка')
    .getByRole('button', { name: 'Исправить начальный остаток' })
    .click();
  const opening = form(page, 'Исправить начальный остаток');
  await opening.getByLabel('Новый начальный остаток').fill('120');
  await expect(opening).toContainText('120,00');
  await opening
    .getByRole('button', { name: 'Исправить остаток', exact: true })
    .click();
  await expect(summary(page, 'Активы')).toHaveText('$120.00');
  await expect(summary(page, 'Доходы за всё время')).toHaveText('$0.00');
  await account(page, 'Пустой', '0');
  await card(page, 'Пустой')
    .getByRole('button', { name: 'Редактировать', exact: true })
    .click();
  await expect(
    form(page, 'Редактировать счёт').getByRole('combobox', {
      name: 'Валюта',
      exact: true,
    }),
  ).toBeEnabled();
  await form(page, 'Редактировать счёт')
    .getByRole('button', { name: 'Отмена', exact: true })
    .click();
  page.once('dialog', (d) => d.accept());
  await card(page, 'Пустой')
    .getByRole('button', { name: 'Удалить', exact: true })
    .click();
  await expect(card(page, 'Пустой')).toHaveCount(0);
  await page.getByRole('button', { name: 'Скрыть суммы' }).click();
  await expect(summary(page, 'Активы')).toHaveText('••••••');
  test.skip(
    process.env.PW_DEV_SERVER === '1',
    'Full offline navigation requires production service worker',
  );
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise((resolve) =>
        navigator.serviceWorker.addEventListener('controllerchange', resolve, {
          once: true,
        }),
      );
  });
  await context.setOffline(true);
  await page.reload();
  await expect(card(page, 'Проверка').locator('.account-balance')).toHaveText(
    '••••••',
  );
  await page.getByRole('button', { name: 'Показать суммы' }).click();
  await expect(
    card(page, 'Проверка').locator('.account-balance'),
  ).toContainText('120,00');
});

test('card actions stay in dialogs; Escape, backdrop and focus preserve page and data', async ({
  page,
}) => {
  await open(page);
  await account(page, 'Модальная карта');
  const actions = [
    ['Пополнить', 'Доход'],
    ['Списать', 'Расход'],
    ['Перевести', 'Перевод'],
    ['Погасить долг', 'Погашение'],
  ];
  for (const [label, type] of actions) {
    const trigger = card(page, 'Модальная карта').getByRole('button', {
      name: label,
      exact: true,
    });
    await trigger.scrollIntoViewIfNeeded();
    const y = await page.evaluate(() => window.scrollY);
    await trigger.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole('combobox', { name: 'Тип', exact: true }),
    ).toHaveText(type);
    await expect(
      dialog.getByRole('combobox', { name: 'Счёт', exact: true }),
    ).toHaveText('Модальная карта · USD');
    expect(
      Math.abs((await page.evaluate(() => window.scrollY)) - y),
    ).toBeLessThanOrEqual(1);
    await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');
    await dialog.getByLabel('Сумма', { exact: true }).fill('12.34');
    const combo = dialog.getByRole('combobox', { name: 'Тип', exact: true });
    await combo.click();
    await combo.press('Escape');
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
    expect(
      Math.abs((await page.evaluate(() => window.scrollY)) - y),
    ).toBeLessThanOrEqual(1);
  }
  await expect(summary(page, 'Активы')).toHaveText('$100.00');
  await card(page, 'Модальная карта')
    .getByRole('button', { name: 'Редактировать', exact: true })
    .click();
  let dialog = page.getByRole('dialog');
  await dialog.getByLabel('Название', { exact: true }).fill('Не сохранять');
  const close = dialog.getByRole('button', { name: 'Закрыть окно' });
  await close.focus();
  await close.press('Shift+Tab');
  await expect(
    dialog.getByRole('button', { name: 'Отмена', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  await page
    .locator('.finance-dialog-backdrop')
    .click({ position: { x: 4, y: 4 } });
  await expect(dialog).toHaveCount(0);
  await expect(card(page, 'Модальная карта')).toBeVisible();
  await card(page, 'Модальная карта')
    .getByRole('button', { name: 'Операции', exact: true })
    .click();
  dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Начальный остаток');
  await dialog.getByRole('button', { name: 'Закрыть окно' }).click();
  await expect(dialog).toHaveCount(0);
});

for (const theme of ['dark', 'light'])
  test(`${theme}: account dialog fits screen and keeps validation inside`, async ({
    page,
  }) => {
    await open(page);
    await account(page, 'Окно');
    if (theme === 'light')
      await page.getByRole('button', { name: 'Переключить тему' }).click();
    await card(page, 'Окно')
      .getByRole('button', { name: 'Списать', exact: true })
      .click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Сумма', { exact: true }).fill('200');
    await dialog.getByRole('button', { name: 'Сохранить операцию' }).click();
    await expect(dialog.getByRole('alert')).toContainText(
      'Недостаточно средств',
    );
    await expect(dialog.getByLabel('Сумма', { exact: true })).toHaveValue(
      '200',
    );
    for (const width of [1440, 1024, 760]) {
      await page.setViewportSize({ width, height: 900 });
      const box = await dialog.boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(10);
      expect(box.x + box.width).toBeLessThanOrEqual(width - 10);
      expect(box.y).toBeGreaterThanOrEqual(10);
      expect(box.y + box.height).toBeLessThanOrEqual(890);
      expect(
        await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThanOrEqual(1);
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    mkdirSync('.artifacts', { recursive: true });
    await page.screenshot({ path: `.artifacts/account-dialog-${theme}.png` });
    await dialog.getByLabel('Сумма', { exact: true }).fill('10');
    await dialog.getByRole('button', { name: 'Сохранить операцию' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(summary(page, 'Активы')).toHaveText('$90.00');
    await page.reload();
    await expect(summary(page, 'Активы')).toHaveText('$90.00');
  });

test('failed database write keeps the dialog and entered values; retry saves exactly once', async ({
  page,
}) => {
  await open(page);
  await account(page, 'Проверка записи');
  await card(page, 'Проверка записи')
    .getByRole('button', { name: 'Списать', exact: true })
    .click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Описание').fill('Надёжная запись');
  await dialog.getByLabel('Сумма', { exact: true }).fill('10');
  await page.evaluate(() => {
    window.originalFinancialPut = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () {
      throw new Error('Тест: запись временно недоступна');
    };
  });
  await dialog.getByRole('button', { name: 'Сохранить операцию' }).click();
  await expect(dialog.getByRole('alert')).toContainText(
    'запись временно недоступна',
  );
  await expect(dialog.getByLabel('Описание')).toHaveValue('Надёжная запись');
  await expect(summary(page, 'Активы')).toHaveText('$100.00');
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = window.originalFinancialPut;
    delete window.originalFinancialPut;
  });
  await dialog
    .getByRole('button', { name: 'Сохранить операцию' })
    .evaluate((el) => {
      el.click();
      el.click();
    });
  await expect(dialog).toHaveCount(0);
  await expect(summary(page, 'Активы')).toHaveText('$90.00');
  await expect(
    page.getByRole('row').filter({
      has: page.getByRole('cell', { name: 'Надёжная запись', exact: true }),
    }),
  ).toHaveCount(1);
});
