import { appKey } from '../tests/fixtures/r02.js';
import { test, expect } from './fixtures';
import { mkdirSync } from 'node:fs';
import {
  choose,
  fill,
  reveal,
  newAccount,
  newOperation,
  financeSection,
} from './helpers';
const form = (page, heading) =>
  page
    .locator('form')
    .filter({ has: page.getByRole('heading', { name: heading, exact: true }) });
async function finance(page) {
  await page.goto('./');
  await page.getByRole('button', { name: 'Финансы', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Финансы 2.0' }),
  ).toBeVisible();
}

test('custom select supports keyboard, Escape, outside click, form values and reset', async ({
  page,
}) => {
  await finance(page);
  await newAccount(page);
  const account = form(page, 'Добавить счёт');
  const combo = account.getByRole('combobox', {
    name: 'Тип счёта',
    exact: true,
  });
  await expect(page.locator('select:visible')).toHaveCount(0);
  await account
    .getByText('Дополнительно: тип и оформление', { exact: true })
    .click();
  await combo.focus();
  await combo.press('ArrowDown');
  await expect(page.getByRole('listbox')).toBeVisible();
  await combo.press('ArrowDown');
  await combo.press('Enter');
  await expect(combo).toHaveText('Наличные');
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await combo.press('Enter');
  await combo.press('ArrowDown');
  await combo.press('Escape');
  await expect(combo).toHaveText('Наличные');
  await expect(combo).toBeFocused();
  await combo.click();
  await account.getByRole('heading', { name: 'Добавить счёт' }).click();
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await choose(
    page,
    account.getByRole('combobox', { name: 'Валюта', exact: true }),
    'RUB',
  );
  await fill(
    page,
    account.getByLabel('Название', { exact: true }),
    'Cash test',
  );
  await account.getByRole('button', { name: 'Создать', exact: true }).click();
  await expect(
    page.getByRole('article', { name: 'Счёт Cash test' }),
  ).toBeVisible();
  await newAccount(page);
  await account
    .getByText('Дополнительно: тип и оформление', { exact: true })
    .click();
  await expect(combo).toHaveText('Дебетовая карта');
});

for (const theme of ['dark', 'light']) {
  test(`${theme}: consistent controls, aligned finance rows and no page overflow`, async ({
    page,
  }) => {
    await finance(page);
    if (theme === 'light')
      await page.getByRole('button', { name: 'Переключить тему' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    for (const width of [1440, 1024, 760]) {
      await page.setViewportSize({ width, height: 1000 });
      const measurements = await page
        .locator('.finance-fields:visible')
        .evaluateAll((grids) =>
          grids.map((grid) =>
            [...grid.children].map((field) => {
              const control = field.querySelector(
                '.ui-input, .ui-select-trigger',
              );
              const rect = control?.getBoundingClientRect();
              const parent = field.getBoundingClientRect();
              return (
                rect && {
                  height: rect.height,
                  left: rect.left,
                  right: rect.right,
                  bottom: rect.bottom,
                  fieldBottom: parent.bottom,
                  parentLeft: parent.left,
                  parentRight: parent.right,
                }
              );
            }),
          ),
        );
      for (const grid of measurements)
        for (const measurement of grid) {
          expect(
            measurement,
            'every grid cell should be a labelled field',
          ).toBeTruthy();
          expect(measurement.height).toBe(42);
          expect(
            Math.abs(measurement.bottom - measurement.fieldBottom),
          ).toBeLessThan(1);
          expect(measurement.left).toBeGreaterThanOrEqual(
            measurement.parentLeft,
          );
          expect(measurement.right).toBeLessThanOrEqual(
            measurement.parentRight + 1,
          );
        }
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        ),
      ).toBeLessThanOrEqual(1);
    }
    await page.setViewportSize({ width: 1440, height: 1100 });
    await page.evaluate(() => window.scrollTo(0, 0));
    mkdirSync('.artifacts', { recursive: true });
    await page.screenshot({ path: `.artifacts/controls-${theme}.png` });
    await financeSection(page, 'Долги и кредитки');
    await page
      .getByRole('button', { name: 'Добавить долг', exact: true })
      .click();
    const mode = form(page, 'Добавить долг').getByRole('combobox', {
      name: 'Правило обязательного платежа',
    });
    await page
      .getByRole('dialog')
      .getByText('Условия: ставка, лимит и платёж', { exact: true })
      .click();
    await mode.click();
    await expect(
      page.getByRole('option', {
        name: 'Фиксированная сумма',
        exact: true,
      }),
    ).toBeVisible();
    const menu = await page.getByRole('listbox').boundingBox();
    expect(menu.x).toBeGreaterThanOrEqual(0);
    expect(menu.x + menu.width).toBeLessThanOrEqual(1440);
    expect(menu.y).toBeGreaterThanOrEqual(0);
    expect(menu.y + menu.height).toBeLessThanOrEqual(1100);
    await page.screenshot({ path: `.artifacts/select-${theme}.png` });
  });
}

test('custom lists work inside dialogs and controlled sections', async ({
  page,
}) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Новая задача', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await choose(
    page,
    dialog.getByRole('combobox', { name: 'Приоритет', exact: true }),
    'Высокий',
  );
  await fill(
    page,
    dialog.getByLabel('Название задачи', { exact: true }),
    'UI test task',
  );
  await dialog.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page.getByText('UI test task', { exact: true })).toBeVisible();
  const readApp = () =>
    page.evaluate((key) => JSON.parse(localStorage.getItem(key)), appKey);
  const afterTask = await readApp();
  await page.getByRole('button', { name: 'Английский', exact: true }).click();
  const level = page.getByRole('combobox', { name: 'Уровень английского' });
  // Navigation also writes app. The English section mounts after its commit.
  await expect(level).toBeVisible();
  const before = await readApp();
  expect(before).toMatchObject({
    active: 'english',
    resetId: afterTask.resetId,
    revision: afterTask.revision + 1,
    tasks: afterTask.tasks,
  });
  expect(before.lastOperationId).not.toBe(afterTask.lastOperationId);
  await choose(page, level, 'B2');
  // The controlled value is published after the exclusive app write completes.
  await expect(level).toHaveText('B2');
  const saved = await readApp();
  expect(saved.lastOperationId).not.toBe(before.lastOperationId);
  expect(saved).toMatchObject({
    active: 'english',
    resetId: before.resetId,
    revision: before.revision + 1,
    englishLevel: 'B2',
    tasks: before.tasks,
  });
  await page.reload();
  await expect(
    page.getByRole('combobox', { name: 'Уровень английского' }),
  ).toHaveText('B2');
  await expect(page.locator('input[type="range"]').first()).toHaveCSS(
    'padding-top',
    '0px',
  );
});

for (const theme of ['dark', 'light']) {
  test(`${theme}: section spacing and all creation dialogs fit the desktop`, async ({
    page,
  }) => {
    await page.goto('./');
    if (theme === 'light')
      await page.getByRole('button', { name: 'Переключить тему' }).click();
    for (const [section, action] of [
      [/^Цели и проекты/, 'Добавить цель'],
      ['Спорт', 'Добавить пробежку'],
      ['Книги', 'Добавить книгу'],
      ['Планирование', 'Новая задача'],
      ['Творчество', 'Новый эксперимент'],
    ]) {
      await page
        .getByRole('button', {
          name: section,
          exact: typeof section === 'string',
        })
        .click();
      await page.getByRole('button', { name: action, exact: true }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      const boxes = await dialog
        .locator('.ui-input, .ui-select-trigger')
        .evaluateAll((elements) =>
          elements.map((element) => {
            const r = element.getBoundingClientRect();
            const p = element.closest('.modal').getBoundingClientRect();
            return {
              height: r.height,
              left: r.left,
              right: r.right,
              parentLeft: p.left,
              parentRight: p.right,
            };
          }),
        );
      for (const box of boxes) {
        expect(box.height).toBe(42);
        expect(box.left - box.parentLeft).toBeGreaterThanOrEqual(20);
        expect(box.parentRight - box.right).toBeGreaterThanOrEqual(20);
      }
      if (await dialog.getByRole('combobox').count()) {
        await dialog.getByRole('combobox').first().click();
        await expect(page.getByRole('listbox')).toBeVisible();
        const bounds = await page.getByRole('listbox').boundingBox();
        expect(bounds.y).toBeGreaterThanOrEqual(0);
        expect(bounds.y + bounds.height).toBeLessThanOrEqual(1000);
        await dialog.getByRole('combobox').first().press('Escape');
      }
      await dialog.getByRole('button', { name: 'Отмена', exact: true }).click();
    }
    for (const section of ['Обзор', 'Английский', 'Настройки']) {
      await page.getByRole('button', { name: section, exact: true }).click();
      for (const width of [1440, 1024, 760]) {
        await page.setViewportSize({ width, height: 1000 });
        expect(
          await page.evaluate(
            () =>
              document.documentElement.scrollWidth -
              document.documentElement.clientWidth,
          ),
        ).toBeLessThanOrEqual(1);
      }
      await page.setViewportSize({ width: 1440, height: 1000 });
    }
  });
}
