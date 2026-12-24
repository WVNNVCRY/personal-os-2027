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
const row = (page, name) =>
  page.getByRole('article', { name: `Счёт ${name}`, exact: true });
const summary = (page, name) =>
  page
    .locator('.finance-summary > div')
    .filter({ has: page.getByText(name, { exact: true }) })
    .locator('strong');
async function open(page) {
  await page.goto('./');
  await page.getByRole('button', { name: 'Финансы', exact: true }).click();
}
async function account(page, name, balance = '100', currency = 'RUB') {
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
  await expect(row(page, name)).toBeVisible();
}
async function action(page, name, label) {
  await row(page, name)
    .getByRole('button', { name: `Действия со счётом ${name}`, exact: true })
    .click();
  await page.getByRole('menuitem', { name: label, exact: true }).click();
  const confirm = page.getByRole('button', {
    name: 'Подтвердить архивирование',
    exact: true,
  });
  if (await confirm.isVisible()) {
    await confirm.click();
    await close(page);
  }
}
async function details(page, name) {
  await row(page, name)
    .getByRole('button', { name: `Открыть счёт ${name}`, exact: true })
    .click();
  await expect(page.getByRole('dialog')).toBeVisible();
  return page.getByRole('dialog');
}
async function close(page) {
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Закрыть окно' })
    .click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}
async function saved(page, notice = 'Операция сохранена') {
  await expect(page.getByRole('dialog').getByRole('status')).toContainText(
    notice,
  );
  await expect(page.getByRole('dialog')).toHaveCount(1);
}

test('row edit, colors, privacy, drag order, archive and export/import persist', async ({
  page,
}) => {
  await open(page);
  await account(page, 'Основная');
  await account(page, 'Запасная', '0');
  await action(page, 'Основная', 'Редактировать');
  const edit = form(page, 'Редактировать счёт');
  await fill(
    page,
    edit.getByLabel('Название', { exact: true }),
    'Переименованная',
  );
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
  await saved(page, 'Данные счёта сохранены');
  await expect(page.getByRole('dialog')).toContainText('🐷');
  await close(page);
  await expect(
    row(page, 'Переименованная').locator('.account-balance'),
  ).toContainText('100,00');
  await row(page, 'Запасная')
    .getByRole('button', { name: 'Переместить Запасная' })
    .dragTo(row(page, 'Переименованная'), { targetPosition: { x: 60, y: 30 } });
  await expect(page.locator('.account-row').first()).toHaveAttribute(
    'aria-label',
    'Счёт Запасная',
  );
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await row(page, 'Запасная')
    .getByRole('button', { name: 'Переместить Запасная' })
    .press('ArrowDown');
  await expect(page.locator('.account-row').first()).toHaveAttribute(
    'aria-label',
    'Счёт Переименованная',
  );
  await page.getByRole('button', { name: 'Скрыть суммы' }).click();
  await expect(
    row(page, 'Переименованная').locator('.account-balance'),
  ).toHaveText('••••••');
  await page.reload();
  await expect(summary(page, 'Активы')).toHaveText('••••••');
  await page.getByRole('button', { name: 'Показать суммы' }).click();
  await action(page, 'Переименованная', 'В архив');
  await expect(row(page, 'Переименованная')).toHaveCount(0);
  await expect(summary(page, 'Активы')).toHaveText('100,00 ₽');
  await choose(
    page,
    page.getByRole('combobox', { name: 'Статус счетов' }),
    'Архив',
  );
  await action(page, 'Переименованная', 'Восстановить');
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
  await expect(row(page, 'Переименованная')).toContainText('🐷');
  await expect(page.locator('.account-row').first()).toHaveAttribute(
    'aria-label',
    'Счёт Переименованная',
  );
});

test('quick operations, overdraft, reconciliation and replacement update one ledger in one window', async ({
  page,
}) => {
  await open(page);
  await account(page, 'Основная');
  await account(page, 'Вторая', '0');
  await action(page, 'Основная', 'Добавить расход');
  let dialog = page.getByRole('dialog'),
    f = form(page, 'Новая операция');
  await expect(
    f.getByRole('combobox', { name: 'Счёт', exact: true }),
  ).toHaveText('Основная · RUB');
  await expect(
    f.getByRole('combobox', { name: 'Счёт назначения', exact: true }),
  ).toHaveCount(0);
  await fill(page, f.getByLabel('Описание'), 'Покупка');
  await fill(page, f.getByLabel('Сумма', { exact: true }), '101');
  await f.getByRole('button', { name: 'Сохранить операцию' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Недостаточно средств');
  await fill(page, f.getByLabel('Сумма', { exact: true }), '10,50');
  await f.getByRole('button', { name: 'Сохранить операцию' }).click();
  await saved(page);
  await expect(
    dialog.locator('.account-details-balance > strong'),
  ).toContainText('89,50');
  await close(page);
  await action(page, 'Основная', 'Перевести');
  f = form(page, 'Новая операция');
  await choose(
    page,
    f.getByRole('combobox', { name: 'Счёт назначения', exact: true }),
    'Вторая · RUB',
  );
  await fill(page, f.getByLabel('Сумма', { exact: true }), '20');
  await expect(f.getByLabel('Получено при переводе')).toHaveCount(0);
  await f.getByRole('button', { name: 'Сохранить операцию' }).click();
  await saved(page);
  await expect(dialog.locator('.account-recent-list li').first()).toContainText(
    '−20,00',
  );
  await close(page);
  await expect(summary(page, 'Расходы за всё время')).toHaveText('10,50 ₽');
  dialog = await details(page, 'Вторая');
  await expect(dialog.locator('.account-recent-list li').first()).toContainText(
    '+20,00',
  );
  await close(page);
  await action(page, 'Основная', 'Сверить остаток');
  const check = form(page, 'Сверить остаток: Основная');
  await fill(page, check.getByLabel('Фактический остаток'), '68.50');
  await fill(
    page,
    check.getByLabel('Причина корректировки'),
    'Неизвестная комиссия',
  );
  await check.getByRole('button', { name: 'Внести корректировку' }).click();
  await saved(page, 'Остаток сверен');
  await expect(dialog).toContainText('Сверено');
  await expect(summary(page, 'Активы')).toHaveText('88,50 ₽');
  await dialog.getByRole('button', { name: 'Вся история' }).click();
  const operation = dialog.getByRole('row').filter({
    has: page.getByRole('cell', {
      name: 'Неизвестная комиссия',
      exact: true,
    }),
  });
  await operation.getByRole('button', { name: 'Изменить' }).click();
  const edit = form(page, 'Редактировать операцию');
  await choose(
    page,
    edit.getByRole('combobox', { name: 'Тип', exact: true }),
    'Расход',
  );
  await edit.getByRole('button', { name: 'Сохранить операцию' }).click();
  await saved(page);
  await dialog.getByRole('button', { name: 'Назад', exact: true }).click();
  await expect(summary(page, 'Расходы за всё время')).toHaveText('11,50 ₽');
  await expect(dialog).toContainText('Требует повторной сверки');
  await dialog.getByRole('button', { name: 'Вся история' }).click();
  await operation.getByRole('button', { name: 'Удалить' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Подтвердить удаление операции' })
    .click();
  await expect(summary(page, 'Активы')).toHaveText('89,50 ₽');
  await dialog.getByRole('button', { name: 'Назад', exact: true }).click();
  await expect(
    dialog.locator('.account-details-balance > strong'),
  ).toContainText('69,50');
  await close(page);
  await action(page, 'Вторая', 'Операции');
  await dialog.locator('details > summary').click();
  await expect(
    dialog.getByRole('combobox', { name: 'Счёт в журнале' }),
  ).toHaveText('Вторая · RUB');
  await expect(
    dialog.getByRole('row').filter({
      has: page.getByRole('cell', { name: 'Покупка', exact: true }),
    }),
  ).toHaveCount(0);
});

for (const theme of ['dark', 'light'])
  test(`${theme}: five account rows fill the list and details fit all widths`, async ({
    page,
  }) => {
    await open(page);
    for (const [name, balance] of [
      ['Карта для ежедневных расходов с длинным названием', '123456789.99'],
      ['Накопления', '500'],
      ['Наличные', '300'],
      ['Отпуск', '200'],
      ['Резерв', '100'],
    ])
      await account(page, name, balance);
    if (theme === 'light')
      await page.getByRole('button', { name: 'Переключить тему' }).click();
    for (const width of [1440, 1024, 760, 480]) {
      await page.setViewportSize({ width, height: 1000 });
      const boxes = await page.locator('.account-row').evaluateAll((rows) =>
        rows.map((row) => {
          const r = row.getBoundingClientRect();
          return {
            x: r.x,
            width: r.width,
            top: r.top,
            bottom: r.bottom,
            height: r.height,
          };
        }),
      );
      expect(boxes).toHaveLength(5);
      for (let i = 0; i < boxes.length; i++) {
        expect(boxes[i].height).toBeGreaterThanOrEqual(68);
        expect(boxes[i].width).toBeCloseTo(boxes[0].width, 0);
        if (i)
          expect(
            Math.abs(boxes[i].top - boxes[i - 1].bottom),
          ).toBeLessThanOrEqual(1);
      }
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        ),
      ).toBeLessThanOrEqual(1);
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page
      .locator('.accounts-section .accounts-list')
      .scrollIntoViewIfNeeded();
    mkdirSync('.artifacts', { recursive: true });
    await page.screenshot({ path: `.artifacts/account-rows-${theme}.png` });
    const dialog = await details(
      page,
      'Карта для ежедневных расходов с длинным названием',
    );
    await expect(
      dialog.getByRole('heading', { name: 'Последние операции', exact: true }),
    ).toBeVisible();
    await page.screenshot({ path: `.artifacts/account-details-${theme}.png` });
    for (const width of [1440, 1024, 760, 480]) {
      await page.setViewportSize({ width, height: 900 });
      const box = await dialog.boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(10);
      expect(box.x + box.width).toBeLessThanOrEqual(width - 10);
      expect(box.y + box.height).toBeLessThanOrEqual(890);
      expect(
        await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThanOrEqual(1);
      const positions = await dialog.evaluate((el) => {
        const box = (selector) => {
          const r = el.querySelector(selector).getBoundingClientRect();
          return {
            left: r.left,
            right: r.right,
            top: r.top,
            bottom: r.bottom,
            width: r.width,
          };
        };
        return {
          primary: box('.account-details-primary'),
          facts: box('.account-details-secondary'),
          overview: box('.account-details-overview'),
          recent: box('section[aria-label="Последние операции"]'),
        };
      });
      if (width > 650) {
        expect(
          Math.abs(positions.primary.top - positions.facts.top),
        ).toBeLessThanOrEqual(1);
        expect(positions.facts.left).toBeGreaterThan(positions.primary.right);
      } else
        expect(positions.facts.top).toBeGreaterThanOrEqual(
          positions.primary.bottom,
        );
      expect(positions.recent.top).toBeGreaterThanOrEqual(
        Math.max(positions.primary.bottom, positions.facts.bottom),
      );
      expect(
        Math.abs(positions.recent.width - positions.overview.width),
      ).toBeLessThanOrEqual(1);
    }
  });

test('opening correction preview, empty-account currency, deletion and offline privacy', async ({
  page,
  context,
}) => {
  await open(page);
  await account(page, 'Проверка');
  await action(page, 'Проверка', 'Исправить начальный остаток');
  const opening = form(page, 'Исправить начальный остаток');
  await fill(page, opening.getByLabel('Новый начальный остаток'), '120');
  await expect(opening).toContainText('120,00');
  await opening
    .getByRole('button', { name: 'Исправить остаток', exact: true })
    .click();
  await saved(page, 'Начальный остаток исправлен');
  await expect(summary(page, 'Доходы за всё время')).toHaveText('0,00 ₽');
  await close(page);
  await account(page, 'Пустой', '0');
  await action(page, 'Пустой', 'Редактировать');
  await expect(
    form(page, 'Редактировать счёт').getByRole('combobox', {
      name: 'Валюта',
      exact: true,
    }),
  ).toBeEnabled();
  await form(page, 'Редактировать счёт')
    .getByRole('button', { name: 'Отмена', exact: true })
    .click();
  await expect(
    page.getByRole('dialog').locator('.account-details'),
  ).toBeVisible();
  await close(page);
  page.once('dialog', (d) => d.accept());
  await action(page, 'Пустой', 'Удалить');
  await expect(row(page, 'Пустой')).toHaveCount(0);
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
  await expect(row(page, 'Проверка').locator('.account-balance')).toHaveText(
    '••••••',
  );
  const dialog = await details(page, 'Проверка');
  await expect(dialog.locator('.account-details-balance > strong')).toHaveText(
    '••••••',
  );
  await close(page);
  await page.getByRole('button', { name: 'Показать суммы' }).click();
  await expect(row(page, 'Проверка').locator('.account-balance')).toContainText(
    '120,00',
  );
});

test('one dialog navigates between details and every action; menu and keyboard preserve focus and data', async ({
  page,
}) => {
  await open(page);
  await account(page, 'Модальная карта');
  await account(page, 'Второй для перевода', '0');
  const trigger = row(page, 'Модальная карта').getByRole('button', {
    name: 'Открыть счёт Модальная карта',
  });
  await trigger.scrollIntoViewIfNeeded();
  const y = await page.evaluate(() => window.scrollY);
  const dialog = await details(page, 'Модальная карта');
  await dialog.evaluate((el) => {
    window.accountDialogElement = el;
  });
  for (const [label, type] of [
    ['Добавить доход', 'Доход'],
    ['Добавить расход', 'Расход'],
    ['Перевести', 'Перевод'],
    ['Возврат покупки', 'Возврат на счёт'],
  ]) {
    await dialog.getByRole('button', { name: label, exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(1);
    expect(
      await dialog.evaluate((el) => el === window.accountDialogElement),
    ).toBe(true);
    await expect(
      dialog.getByRole('combobox', { name: 'Тип', exact: true }),
    ).toHaveText(type);
    await expect(
      dialog.getByRole('combobox', { name: 'Счёт', exact: true }),
    ).toHaveText('Модальная карта · RUB');
    await fill(page, dialog.getByLabel('Сумма', { exact: true }), '12.34');
    const combo = dialog.getByRole('combobox', { name: 'Тип', exact: true });
    await expect(combo).toBeDisabled();
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Назад', exact: true }).click();
    await expect(dialog.locator('.account-details')).toBeVisible();
    expect(
      await dialog.evaluate((el) => el === window.accountDialogElement),
    ).toBe(true);
    expect(
      Math.abs((await page.evaluate(() => window.scrollY)) - y),
    ).toBeLessThanOrEqual(1);
  }
  await expect(summary(page, 'Активы')).toHaveText('100,00 ₽');
  await dialog
    .getByRole('button', { name: 'Редактировать', exact: true })
    .click();
  await fill(
    page,
    dialog.getByLabel('Название', { exact: true }),
    'Не сохранять',
  );
  const back = dialog.getByRole('button', { name: 'Назад', exact: true });
  await back.focus();
  await back.press('Shift+Tab');
  await expect(
    dialog.getByRole('button', { name: 'Отмена', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(back).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden');
  const menuTrigger = row(page, 'Модальная карта').getByRole('button', {
    name: 'Действия со счётом Модальная карта',
  });
  await menuTrigger.click();
  await expect(page.getByRole('menu')).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(menuTrigger).toBeFocused();
  await menuTrigger.click();
  await page.getByRole('menuitem', { name: 'Операции', exact: true }).click();
  await expect(dialog).toContainText('Начальный остаток');
  await page
    .locator('.finance-dialog-backdrop')
    .click({ position: { x: 4, y: 4 } });
  await expect(dialog).toHaveCount(0);
  await expect(menuTrigger).toBeFocused();
});

for (const theme of ['dark', 'light'])
  test(`${theme}: operation validation stays inside and save returns to updated details`, async ({
    page,
  }) => {
    await open(page);
    await account(page, 'Окно');
    if (theme === 'light')
      await page.getByRole('button', { name: 'Переключить тему' }).click();
    await action(page, 'Окно', 'Добавить расход');
    const dialog = page.getByRole('dialog');
    await fill(page, dialog.getByLabel('Сумма', { exact: true }), '200');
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
      expect(box.y + box.height).toBeLessThanOrEqual(890);
      expect(
        await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThanOrEqual(1);
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    mkdirSync('.artifacts', { recursive: true });
    await page.screenshot({ path: `.artifacts/account-dialog-${theme}.png` });
    await fill(page, dialog.getByLabel('Сумма', { exact: true }), '10');
    await dialog.getByRole('button', { name: 'Сохранить операцию' }).click();
    await saved(page);
    await expect(
      dialog.locator('.account-details-balance > strong'),
    ).toContainText('90,00');
    await close(page);
    await page.reload();
    await expect(summary(page, 'Активы')).toHaveText('90,00 ₽');
  });

test('failed database write keeps values; double retry saves one operation then shows details', async ({
  page,
}) => {
  await open(page);
  await account(page, 'Проверка записи');
  await action(page, 'Проверка записи', 'Добавить расход');
  const dialog = page.getByRole('dialog');
  await fill(page, dialog.getByLabel('Описание'), 'Надёжная запись');
  await fill(page, dialog.getByLabel('Сумма', { exact: true }), '10');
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
  await expect(summary(page, 'Активы')).toHaveText('100,00 ₽');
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
  await saved(page);
  await expect(
    dialog
      .locator('.account-recent-list li')
      .filter({ hasText: 'Надёжная запись' }),
  ).toHaveCount(1);
  await close(page);
  await expect(summary(page, 'Активы')).toHaveText('90,00 ₽');
});

test('details show five chronological operations, manual FX, private notes and native transfer directions', async ({
  page,
}) => {
  await open(page);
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
  await account(page, 'Доллары', '100', 'USD');
  await account(page, 'Евро', '100', 'EUR');
  let dialog = await details(page, 'Евро');
  await expect(dialog.locator('.account-details-balance')).toContainText(
    '12 500,00',
  );
  await expect(dialog).toContainText('Ручной курс');
  await close(page);
  await expect(row(page, 'Евро')).not.toContainText('12 500,00');
  dialog = await details(page, 'Доллары');
  for (const [date, title] of [
    ['2026-01-03', 'Третье'],
    ['2026-01-04', 'Четвёртое'],
    ['2026-01-05', 'Пятое'],
    ['2026-01-06', 'Шестое'],
    ['2026-01-02', 'Задним числом'],
  ]) {
    await dialog
      .getByRole('button', { name: 'Добавить доход', exact: true })
      .click();
    await fill(page, dialog.getByLabel('Описание'), title);
    await fill(page, dialog.getByLabel('Дата', { exact: true }), date);
    await fill(page, dialog.getByLabel('Сумма', { exact: true }), '1');
    await dialog.getByRole('button', { name: 'Сохранить операцию' }).click();
    await saved(page);
  }
  await expect(dialog.locator('.account-recent-list li')).toHaveCount(5);
  await expect(dialog.locator('.account-recent-list li').first()).toContainText(
    'Шестое',
  );
  await expect(dialog.locator('.account-recent-list li').last()).toContainText(
    'Задним числом',
  );
  await dialog.getByRole('button', { name: 'Перевести', exact: true }).click();
  await choose(
    page,
    dialog.getByRole('combobox', { name: 'Счёт назначения', exact: true }),
    'Евро · EUR',
  );
  await fill(page, dialog.getByLabel('Сумма', { exact: true }), '20');
  await dialog
    .getByRole('button', { name: 'Подставить сумму по курсу' })
    .click();
  await expect(dialog.getByLabel('Получено при переводе')).toHaveValue('16.00');
  await dialog.getByRole('button', { name: 'Сохранить операцию' }).click();
  await saved(page);
  await expect(dialog.locator('.account-recent-list li').first()).toContainText(
    '−20,00',
  );
  await close(page);
  dialog = await details(page, 'Евро');
  await expect(dialog.locator('.account-recent-list li').first()).toContainText(
    '+16,00',
  );
  await expect(
    dialog.locator('.account-details-balance > strong'),
  ).toContainText('116,00');
  await close(page);
  await page.getByRole('button', { name: 'Скрыть суммы' }).click();
  dialog = await details(page, 'Евро');
  await expect(dialog.locator('.account-details-balance > strong')).toHaveText(
    '••••••',
  );
  await expect(
    dialog.locator('.account-recent-list li > strong').first(),
  ).toHaveText('••••••');
  await expect(dialog).not.toContainText('116,00');
});

test('details archive, restore and delete keep balances and return safely to the list', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page);
  await account(page, 'Остаётся');
  await account(page, 'Удаляемый', '0');
  const dialog = await details(page, 'Остаётся');
  await dialog.getByRole('button', { name: 'В архив', exact: true }).click();
  await dialog
    .getByRole('button', { name: 'Подтвердить архивирование', exact: true })
    .click();
  await saved(page, 'Статус счёта обновлён');
  await expect(
    dialog.getByRole('button', { name: 'Добавить расход', exact: true }),
  ).toHaveCount(0);
  await expect(summary(page, 'Активы')).toHaveText('100,00 ₽');
  await dialog
    .getByRole('button', { name: 'Восстановить', exact: true })
    .click();
  await saved(page, 'Статус счёта обновлён');
  await expect(
    dialog.getByRole('button', { name: 'Добавить расход', exact: true }),
  ).toBeVisible();
  await close(page);
  await details(page, 'Удаляемый');
  page.once('dialog', (d) => d.accept());
  await dialog.getByRole('button', { name: 'Удалить', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(row(page, 'Удаляемый')).toHaveCount(0);
  await expect(
    row(page, 'Остаётся').getByRole('button', {
      name: 'Открыть счёт Остаётся',
    }),
  ).toBeFocused();
  await expect(summary(page, 'Активы')).toHaveText('100,00 ₽');
  expect(errors).toEqual([]);
});
