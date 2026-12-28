import { appKey } from '../tests/fixtures/r02.js';
import { test, expect } from './fixtures';
import { choose } from './helpers';
import { mkdirSync, readFileSync } from 'node:fs';
test.use({ timezoneId: 'UTC' });
const card = (page, name) =>
  page.getByRole('article', {
    name: `Привычка ${name}`,
    exact: true,
    includeHidden: true,
  });
async function open(page) {
  await page.goto('./');
  await page.getByRole('button', { name: 'Привычки', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Привычки.', exact: true }),
  ).toBeVisible();
}
async function create(page, name, type = 'repeat') {
  await page
    .getByRole('button', { name: 'Добавить привычку', exact: true })
    .click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Название', { exact: true }).fill(name);
  if (type === 'quit') {
    await choose(
      page,
      dialog.getByRole('combobox', { name: 'Как отслеживать' }),
      'Отказаться от привычки',
    );
    await dialog.getByLabel('Дата и время начала').fill('2026-12-19T10:00:00');
  } else await dialog.getByLabel('Повторений для дневной цели').fill('2');
  await dialog
    .getByRole('button', { name: 'Создать привычку', exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(card(page, name)).toBeVisible();
}
const metric = (row, name) =>
  row.getByText(name, { exact: true }).locator('..').locator('dd');
test('repeat marks, undo, historical correction, streak and edit survive reload', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-12-22T12:00:00Z'));
  await open(page);
  await create(page, 'Чтение');
  const c = card(page, 'Чтение');
  await c.getByRole('button', { name: '+1 сегодня', exact: true }).click();
  await expect(metric(c, 'Всего повторений')).toHaveText('1');
  await c.getByRole('button', { name: '+1 сегодня', exact: true }).click();
  await expect(
    c.getByText('Дневная цель выполнена', { exact: true }),
  ).toBeVisible();
  await expect(metric(c, 'Текущая серия, дней')).toHaveText('1');
  await c
    .getByRole('button', { name: 'Убрать одно выполнение Чтение' })
    .click();
  await expect(metric(c, 'Всего повторений')).toHaveText('1');
  await c
    .getByRole('button', { name: '2026-12-21: 0 выполнений', exact: true })
    .click();
  const d = page.getByRole('dialog');
  await d.getByLabel('Выполнений', { exact: true }).fill('2');
  await d.getByRole('button', { name: 'Сохранить отметку' }).click();
  await expect(d.getByRole('status')).toContainText('Отметка сохранена');
  await d.getByLabel('День', { exact: true }).fill('2026-12-22');
  await d.getByLabel('Выполнений', { exact: true }).fill('2');
  await d.getByRole('button', { name: 'Сохранить отметку' }).click();
  await expect(metric(c, 'Всего повторений')).toHaveText('4');
  await expect(metric(c, 'Текущая серия, дней')).toHaveText('2');
  await d.getByRole('button', { name: 'Закрыть окно' }).click();
  await c
    .getByRole('button', { name: 'Редактировать Чтение', exact: true })
    .click();
  await expect(
    d.getByRole('combobox', { name: 'Как отслеживать' }),
  ).toBeDisabled();
  await d.getByLabel('Название', { exact: true }).fill('Читать книги');
  await d.getByRole('button', { name: 'Сохранить привычку' }).click();
  // A click can finish while the revision check is still waiting for IndexedDB.
  await expect(
    page.getByText('Привычка обновлена', { exact: true }),
  ).toBeVisible();
  await expect(card(page, 'Читать книги')).toBeVisible();
  await page.reload();
  await expect(
    metric(card(page, 'Читать книги'), 'Всего повторений'),
  ).toHaveText('4');
  await expect(
    metric(card(page, 'Читать книги'), 'Лучшая серия, дней'),
  ).toHaveText('2');
  await card(page, 'Читать книги')
    .getByRole('button', { name: 'История', exact: true })
    .click();
  await d.getByLabel('День', { exact: true }).fill('2026-12-21');
  await d.getByLabel('Выполнений', { exact: true }).fill('0');
  await d.getByRole('button', { name: 'Сохранить отметку' }).click();
  await expect(
    metric(card(page, 'Читать книги'), 'Текущая серия, дней'),
  ).toHaveText('1');
});
test('quit timer ticks from persisted start; restart requires confirmation and preserves history', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-12-22T12:00:00Z'));
  await open(page);
  await create(page, 'Без курения', 'quit');
  const c = card(page, 'Без курения'),
    timer = c.getByRole('timer');
  await expect(timer.locator('strong')).toHaveText(['03', '02', '00', '00']);
  const snapshot = () =>
    page.evaluate((key) => localStorage.getItem(key), appKey);
  const original = await snapshot();
  await page.clock.setFixedTime(new Date('2026-12-22T12:00:05Z'));
  await expect(timer.locator('strong').last()).toHaveText('05');
  await c.getByRole('button', { name: 'Новый старт', exact: true }).click();
  const d = page.getByRole('dialog');
  await d.getByRole('button', { name: 'Отмена', exact: true }).click();
  await expect(timer.locator('strong').first()).toHaveText('03');
  expect(await snapshot()).toBe(original);
  await c.getByRole('button', { name: 'Новый старт', exact: true }).click();
  await d.getByRole('button', { name: 'Подтвердить новый старт' }).click();
  await expect(timer.locator('strong')).toHaveText(['00', '00', '00', '00']);
  await expect(metric(c, 'Лучший период, полных дней')).toHaveText('3');
  await expect(metric(c, 'Предыдущих периодов')).toHaveText('1');
  await page.reload();
  await expect(metric(c, 'Предыдущих периодов')).toHaveText('1');
  await c.getByRole('button', { name: 'История', exact: true }).click();
  await expect(d.locator('.habit-history li')).toHaveCount(1);
  await expect(d.locator('.habit-history')).toContainText(
    '3 дн. 2 ч. 0 мин. 5 сек.',
  );
  await page.keyboard.press('Escape');
  await expect(
    c.getByRole('button', { name: 'История', exact: true }),
  ).toBeFocused();
  const committed = await snapshot();
  await page.clock.setFixedTime(new Date('2026-12-22T12:00:04Z'));
  const button = c.getByRole('button', { name: 'Новый старт', exact: true });
  await expect(button).toBeDisabled();
  await expect(c.getByText(/Проверьте системное время/)).toBeVisible();
  await page.clock.setFixedTime(new Date('2026-12-22T12:00:06Z'));
  await expect(button).toBeEnabled();
  expect(await snapshot()).toBe(committed);
});
for (const theme of ['dark', 'light'])
  test(`${theme}: habits and custom forms fit both desktop and narrow screens, filters and deletion work`, async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.clock.setFixedTime(new Date('2026-12-22T12:00:00Z'));
    await open(page);
    await create(page, 'Прогулка');
    await create(page, 'Без курения', 'quit');
    if (theme === 'light')
      await page.getByRole('button', { name: 'Переключить тему' }).click();
    for (const width of [1440, 1024, 760, 480]) {
      await page.setViewportSize({ width, height: 1000 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
      ).toBeLessThanOrEqual(1);
      await page
        .getByRole('button', { name: 'Добавить привычку', exact: true })
        .click();
      const d = page.getByRole('dialog');
      expect(
        await d.evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThanOrEqual(1);
      await choose(
        page,
        d.getByRole('combobox', { name: 'Как отслеживать' }),
        'Отказаться от привычки',
      );
      await expect(d.getByLabel('Дата и время начала')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(
        page.getByRole('button', { name: 'Добавить привычку', exact: true }),
      ).toBeFocused();
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    mkdirSync('.artifacts', { recursive: true });
    await page.screenshot({
      path: `.artifacts/habits-${theme}.png`,
      fullPage: true,
    });
    await choose(
      page,
      page.getByRole('combobox', { name: 'Режим привычек' }),
      'Таймеры отказа',
    );
    await expect(card(page, 'Прогулка')).toHaveCount(0);
    await create(page, 'Зарядка');
    await expect(card(page, 'Прогулка')).toBeVisible();
    await expect(card(page, 'Зарядка')).toBeVisible();
    await expect(card(page, 'Без курения')).toBeVisible();
    await card(page, 'Без курения')
      .getByRole('button', { name: 'Удалить Без курения', exact: true })
      .click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Отмена', exact: true })
      .click();
    await expect(card(page, 'Без курения')).toBeVisible();
    await card(page, 'Без курения')
      .getByRole('button', { name: 'Удалить Без курения', exact: true })
      .click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Удалить привычку', exact: true })
      .click();
    await expect(card(page, 'Без курения')).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Добавить привычку', exact: true }),
    ).toBeFocused();
    expect(errors).toEqual([]);
  });
test('habits backup restores both modes; invalid habit import leaves existing data intact; production reloads offline', async ({
  page,
  context,
}) => {
  await page.clock.setFixedTime(new Date('2026-12-22T12:00:00Z'));
  await open(page);
  await create(page, 'Чтение');
  await card(page, 'Чтение')
    .getByRole('button', { name: '+1 сегодня', exact: true })
    .click();
  await create(page, 'Без курения', 'quit');
  await page.getByRole('button', { name: 'Настройки', exact: true }).click();
  const downloading = page.waitForEvent('download');
  await page
    .getByRole('button', { name: 'Скачать резервную копию', exact: true })
    .click();
  const backup = JSON.parse(
    readFileSync(await (await downloading).path(), 'utf8'),
  );
  expect(backup.app.habitTrackers).toHaveLength(2);
  await page
    .getByRole('button', { name: 'Очистить данные', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Да, очистить данные', exact: true })
    .click();
  await expect(page.getByText('Данные очищены', { exact: true })).toBeVisible();
  const file = (value) => ({
    name: 'habits-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(value)),
  });
  await page.locator('input[type="file"]').setInputFiles(file(backup));
  await expect(
    page.getByText('Данные восстановлены', { exact: true }),
  ).toBeVisible();
  const invalid = structuredClone(backup);
  invalid.app.habitTrackers[0].target = -1;
  await page.locator('input[type="file"]').setInputFiles(file(invalid));
  await expect(page.getByText(/Укажите целое число от 1/)).toBeVisible();
  await page.getByRole('button', { name: 'Привычки', exact: true }).click();
  await expect(metric(card(page, 'Чтение'), 'Всего повторений')).toHaveText(
    '1',
  );
  await expect(
    card(page, 'Без курения').getByRole('timer').locator('strong').first(),
  ).toHaveText('03');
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
  await expect(metric(card(page, 'Чтение'), 'Всего повторений')).toHaveText(
    '1',
  );
  await expect(
    card(page, 'Без курения').getByRole('timer').locator('strong').first(),
  ).toHaveText('03');
  await context.setOffline(false);
});

test('failed local save retains form values and retry creates exactly one habit', async ({
  page,
}) => {
  await open(page);
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    window.restoreHabitStorage = () => (Storage.prototype.setItem = original);
    Storage.prototype.setItem = function (key, value) {
      if (
        key === 'personal-os-2027' &&
        JSON.parse(value).habitTrackers?.some(
          (h) => h.name === 'Проверка записи',
        )
      )
        throw Error('Тест: хранилище недоступно');
      return original.call(this, key, value);
    };
  });
  await page
    .getByRole('button', { name: 'Добавить привычку', exact: true })
    .click();
  const d = page.getByRole('dialog');
  await d.getByLabel('Название', { exact: true }).fill('Проверка записи');
  await d
    .getByRole('button', { name: 'Создать привычку', exact: true })
    .click();
  await expect(d.getByRole('alert')).toHaveText('Тест: хранилище недоступно');
  await expect(d.getByLabel('Название', { exact: true })).toHaveValue(
    'Проверка записи',
  );
  await page.evaluate(() => window.restoreHabitStorage());
  await d
    .getByRole('button', { name: 'Создать привычку', exact: true })
    .click();
  await expect(d).toHaveCount(0);
  await expect(page.getByRole('article')).toHaveCount(1);
  await page.reload();
  await expect(card(page, 'Проверка записи')).toBeVisible();
});
