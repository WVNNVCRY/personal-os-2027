import { test, expect } from './fixtures';
import { choose } from './helpers';
import { readFileSync, mkdirSync } from 'node:fs';
async function open(p) {
  await p.goto('./');
  await p.getByRole('button', { name: 'Спорт', exact: true }).click();
  await expect(
    p.getByRole('heading', { name: 'Спорт', exact: true }),
  ).toBeVisible();
}
const row = (p, title) =>
  p.getByRole('button', { name: `Открыть тренировку ${title}`, exact: true });
async function run(p, title = 'Утренняя', distance = '5', duration = '25:00') {
  await p
    .getByRole('button', { name: 'Добавить пробежку', exact: true })
    .click();
  const d = p.getByRole('dialog');
  await d.getByLabel('Название тренировки').fill(title);
  await d.getByLabel('Дата тренировки').fill('2026-12-01');
  await d.getByLabel('Дистанция, км').fill(distance);
  await d.getByLabel('Длительность (мм:сс или чч:мм:сс)').fill(duration);
  await d
    .getByRole('button', { name: 'Сохранить тренировку', exact: true })
    .click();
  await expect(d).toHaveCount(0);
  await expect(row(p, title)).toBeVisible();
}
async function strength(p, title = 'Силовая А') {
  await p
    .getByRole('button', { name: 'Добавить силовую', exact: true })
    .click();
  const d = p.getByRole('dialog');
  await d.getByLabel('Название тренировки').fill(title);
  await d.getByLabel('Дата тренировки').fill('2026-12-02');
  await d.getByLabel('Длительность (мм:сс или чч:мм:сс)').fill('40:00');
  await d
    .getByRole('button', { name: 'Добавить упражнение', exact: true })
    .click();
  await d.getByLabel('Упражнение 1', { exact: true }).fill('Жим гантелей');
  await d.getByLabel('Повторы 1.1', { exact: true }).fill('10');
  await d.getByLabel('Вес 1.1', { exact: true }).fill('20,5');
  await d
    .getByRole('button', {
      name: 'Добавить подход к упражнению 1',
      exact: true,
    })
    .click();
  await d.getByLabel('Повторы 1.2', { exact: true }).fill('8');
  await d.getByLabel('Вес 1.2', { exact: true }).fill('22');
  return d;
}
async function close(p) {
  await p
    .getByRole('dialog')
    .getByRole('button', { name: 'Закрыть окно' })
    .click();
  await expect(p.getByRole('dialog')).toHaveCount(0);
}
const metric = (p, label) =>
  p
    .locator('.sport-metrics > div')
    .filter({ has: p.getByText(label, { exact: true }) })
    .locator('strong');
test('running and strength facts, guarded forms, filters and CRUD recalculate without mixed pace; personal templates copy exact sets', async ({
  page: p,
}) => {
  await open(p);
  await run(p);
  let d = await strength(p);
  await d
    .getByRole('button', { name: 'Добавить упражнение', exact: true })
    .click();
  await d.getByLabel('Упражнение 2', { exact: true }).fill('Планка');
  await choose(
    p,
    d.getByRole('combobox', { name: 'Единица упражнения 2' }),
    'Секунды',
  );
  await d.getByLabel('Секунды 2.1').fill('60');
  await d.getByLabel('Вес 2.1').fill('0');
  await d
    .getByRole('button', { name: 'Сохранить тренировку', exact: true })
    .click();
  await expect(d).toHaveCount(0);
  await expect(metric(p, 'Темп бега')).toHaveText('5:00 /км');
  await expect(metric(p, 'Силовых')).toHaveText('1');
  await row(p, 'Силовая А').click();
  d = p.getByRole('dialog');
  await expect(d).toContainText('381 кг');
  await expect(d).toContainText('60 сек.');
  await d.getByRole('button', { name: 'Сохранить как шаблон' }).click();
  await d.getByLabel('Название шаблона').fill('Моя силовая');
  await d
    .getByRole('button', { name: 'Сохранить шаблон', exact: true })
    .click();
  await p
    .getByRole('button', { name: 'Шаблоны тренировок', exact: true })
    .click();
  await p
    .getByRole('button', { name: 'Открыть шаблон Моя силовая', exact: true })
    .click();
  d = p.getByRole('dialog');
  await d.getByRole('button', { name: 'Использовать шаблон' }).click();
  await expect(d.getByLabel('Вес 1.1')).toHaveValue('20.5');
  await expect(d.getByLabel('Вес 1.2')).toHaveValue('22');
  await expect(d.getByLabel('Повторы 1.2')).toHaveValue('8');
  await d.getByLabel('Название тренировки').fill('По шаблону');
  await d
    .getByRole('button', { name: 'Сохранить тренировку', exact: true })
    .click();
  await p
    .getByRole('button', { name: 'Журнал тренировок', exact: true })
    .click();
  await expect(row(p, 'По шаблону')).toBeVisible();
  await row(p, 'Утренняя').click();
  d = p.getByRole('dialog');
  await d.getByRole('button', { name: 'Редактировать', exact: true }).click();
  await d.getByLabel('Дистанция, км').fill('0');
  await d
    .getByRole('button', { name: 'Сохранить тренировку', exact: true })
    .click();
  await expect(d.getByRole('alert')).toBeVisible();
  await expect(d.getByLabel('Длительность (мм:сс или чч:мм:сс)')).toHaveValue(
    '25:00',
  );
  await d.getByLabel('Дистанция, км').fill('10');
  await d.getByLabel('Длительность (мм:сс или чч:мм:сс)').fill('50:00');
  await d
    .getByRole('button', { name: 'Сохранить тренировку', exact: true })
    .click();
  await expect(metric(p, 'Бег, км')).toHaveText('10');
  await expect(metric(p, 'Темп бега')).toHaveText('5:00 /км');
  await p.getByRole('textbox', { name: 'Поиск тренировок' }).fill('ЖИМ');
  await expect(row(p, 'Утренняя')).toHaveCount(0);
  await expect(row(p, 'Силовая А')).toBeVisible();
  await choose(
    p,
    p.getByRole('combobox', { name: 'Вид тренировки в журнале' }),
    'Бег',
  );
  await expect(row(p, 'Силовая А')).toHaveCount(0);
  await p.getByRole('button', { name: 'Сбросить фильтры' }).click();
  await p.getByLabel('Тренировки с даты').fill('2026-12-03');
  await p.getByLabel('Тренировки по дату').fill('2026-12-01');
  await expect(p.getByRole('alert')).toContainText('диапазон');
  await p.getByRole('button', { name: 'Сбросить фильтры' }).click();
  await row(p, 'Утренняя').click();
  d = p.getByRole('dialog');
  await d.getByRole('button', { name: 'Удалить', exact: true }).click();
  await d.getByRole('button', { name: 'Отмена', exact: true }).click();
  await expect(d).toContainText('10 км');
  await d.getByRole('button', { name: 'Удалить', exact: true }).click();
  await d.getByRole('button', { name: 'Подтвердить удаление' }).click();
  await expect(row(p, 'Утренняя')).toHaveCount(0);
  await expect(metric(p, 'Темп бега')).toHaveText('—');
  await p.reload();
  await p.getByRole('button', { name: 'Спорт', exact: true }).click();
  await expect(row(p, 'Силовая А')).toBeVisible();
  await p
    .getByRole('button', { name: 'Шаблоны тренировок', exact: true })
    .click();
  await p
    .getByRole('button', { name: 'Открыть шаблон Моя силовая', exact: true })
    .click();
  d = p.getByRole('dialog');
  await d.getByRole('button', { name: 'Редактировать', exact: true }).click();
  await d.getByLabel('Название шаблона').fill('Изменённый шаблон');
  await d
    .getByRole('button', { name: 'Сохранить шаблон', exact: true })
    .click();
  await p
    .getByRole('button', {
      name: 'Открыть шаблон Изменённый шаблон',
      exact: true,
    })
    .click();
  d = p.getByRole('dialog');
  await d.getByRole('button', { name: 'Удалить', exact: true }).click();
  await d.getByRole('button', { name: 'Подтвердить удаление' }).click();
  await p
    .getByRole('button', { name: 'Журнал тренировок', exact: true })
    .click();
  await expect(row(p, 'По шаблону')).toBeVisible();
});
test('old records migrate once without fake exercise details or dates; deleting a migrated row does not resurrect it', async ({
  page: p,
}) => {
  await p.addInitScript(() => {
    if (!localStorage.getItem('seeded')) {
      localStorage.setItem('seeded', '1');
      localStorage.setItem(
        'personal-os-2027',
        JSON.stringify({
          active: 'sport',
          runs: [
            { id: 'a', kind: 'Бег', km: 5, minutes: 25, date: '2026-12-01' },
            { id: 'a', kind: 'Силовая', minutes: 40, note: 'Старая силовая' },
            { kind: 'Мобильность', minutes: 10 },
          ],
        }),
      );
    }
  });
  await open(p);
  await expect(
    p.getByText('Перенесено старых записей:', { exact: false }),
  ).toContainText('3');
  await expect(metric(p, 'Темп бега')).toHaveText('5:00 /км');
  await row(p, 'Силовая').click();
  let d = p.getByRole('dialog');
  await expect(d).toContainText('Дата не указана');
  await expect(d).toContainText('Детали упражнений отсутствуют');
  await d.getByRole('button', { name: 'Редактировать', exact: true }).click();
  await expect(d.getByLabel('Дата тренировки')).toHaveValue('');
  await d.getByLabel('Дата тренировки').fill('2026-12-02');
  await d.getByLabel('Название тренировки').fill('Уточнённая силовая');
  await d
    .getByRole('button', { name: 'Сохранить тренировку', exact: true })
    .click();
  await row(p, 'Бег').click();
  d = p.getByRole('dialog');
  await d.getByRole('button', { name: 'Удалить', exact: true }).click();
  await d.getByRole('button', { name: 'Подтвердить удаление' }).click();
  await expect(row(p, 'Бег')).toHaveCount(0);
  await p.reload();
  await expect(row(p, 'Бег')).toHaveCount(0);
  await expect(row(p, 'Уточнённая силовая')).toBeVisible();
  await expect(row(p, 'Мобильность')).toBeVisible();
});
for (const theme of ['dark', 'light'])
  test(`${theme}: sport forms fit screens, keyboard preserves drafts, offline create and repeat work`, async ({
    page: p,
    context,
  }) => {
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await open(p);
    if (theme === 'light')
      await p.getByRole('button', { name: 'Переключить тему' }).click();
    let d = await strength(p, 'Проверка интерфейса');
    for (const width of [1440, 1024, 760, 480, 320]) {
      await p.setViewportSize({ width, height: 900 });
      expect(
        await d.evaluate((e) => e.scrollWidth - e.clientWidth),
      ).toBeLessThanOrEqual(1);
      const save = d.getByRole('button', {
        name: 'Сохранить тренировку',
        exact: true,
      });
      await save.scrollIntoViewIfNeeded();
      await expect(save).toBeInViewport();
    }
    await p.setViewportSize({ width: 1440, height: 1000 });
    mkdirSync('.artifacts', { recursive: true });
    await p.screenshot({ path: `.artifacts/sport-${theme}.png` });
    await d
      .getByRole('button', { name: 'Сохранить тренировку', exact: true })
      .click();
    await row(p, 'Проверка интерфейса').focus();
    await p.keyboard.press('Enter');
    await p.keyboard.press('Escape');
    await expect(row(p, 'Проверка интерфейса')).toBeFocused();
    await p.getByRole('button', { name: 'Как пользоваться спортом' }).click();
    await expect(p.getByRole('dialog')).toContainText('Повторы и секунды');
    await p.keyboard.press('Escape');
    await p.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await context.setOffline(true);
    await p.reload();
    await p.getByRole('button', { name: 'Спорт', exact: true }).click();
    await run(p, 'Без интернета', '6', '30:00');
    await row(p, 'Без интернета').click();
    d = p.getByRole('dialog');
    await d.getByRole('button', { name: 'Повторить тренировку' }).click();
    await d.getByLabel('Название тренировки').fill('Повтор');
    await expect(d.getByLabel('Дистанция, км')).toHaveValue('6');
    await d
      .getByRole('button', { name: 'Сохранить тренировку', exact: true })
      .click();
    await expect(row(p, 'Повтор')).toBeVisible();
    expect(errors).toEqual([]);
  });
test('sport backup restores templates and records, rejects corrupt data atomically, and reset clears sports without resurrection', async ({
  page: p,
}) => {
  await open(p);
  await run(p);
  await row(p, 'Утренняя').click();
  let d = p.getByRole('dialog');
  await d.getByRole('button', { name: 'Сохранить как шаблон' }).click();
  await d.getByLabel('Название шаблона').fill('Беговой шаблон');
  await d
    .getByRole('button', { name: 'Сохранить шаблон', exact: true })
    .click();
  await p.getByRole('button', { name: 'Настройки', exact: true }).click();
  const dl = p.waitForEvent('download');
  await p
    .getByRole('button', { name: 'Скачать резервную копию', exact: true })
    .click();
  const download = await dl;
  const backup = JSON.parse(readFileSync(await download.path(), 'utf8'));
  expect(backup.sport.workouts).toHaveLength(1);
  expect(backup.sport.templates).toHaveLength(1);
  const upload = async (data) => {
    await p.locator('input[type="file"]').setInputFiles({
      name: 'sport.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)),
    });
  };
  await upload({
    ...backup,
    sport: {
      ...backup.sport,
      workouts: [{ ...backup.sport.workouts[0], distanceM: -1 }],
    },
  });
  await expect(
    p.getByText('Неверная дистанция', { exact: true }),
  ).toBeVisible();
  await upload(backup);
  await expect(
    p.getByText('Данные восстановлены', { exact: true }),
  ).toBeVisible();
  await p.getByRole('button', { name: 'Очистить данные', exact: true }).click();
  d = p.getByRole('dialog');
  await d
    .getByRole('button', { name: 'Да, очистить данные', exact: true })
    .click();
  await expect(p.getByText('Данные очищены', { exact: true })).toBeVisible();
  await p.reload();
  await p.getByRole('button', { name: 'Спорт', exact: true }).click();
  await expect(row(p, 'Утренняя')).toHaveCount(0);
  await p
    .getByRole('button', { name: 'Шаблоны тренировок', exact: true })
    .click();
  await expect(
    p.getByRole('button', { name: 'Открыть шаблон Беговой шаблон' }),
  ).toHaveCount(0);
});
test('concurrent sport edit retains the draft and rejects stale overwrite or deletion', async ({
  page: p,
  context,
}) => {
  await open(p);
  await run(p);
  await row(p, 'Утренняя').click();
  let d = p.getByRole('dialog');
  await d.getByRole('button', { name: 'Редактировать', exact: true }).click();
  await d.getByLabel('Название тренировки').fill('Мой черновик');
  const other = await context.newPage();
  await open(other);
  await row(other, 'Утренняя').click();
  const od = other.getByRole('dialog');
  await od.getByRole('button', { name: 'Редактировать', exact: true }).click();
  await od.getByLabel('Название тренировки').fill('Вторая вкладка');
  await od
    .getByRole('button', { name: 'Сохранить тренировку', exact: true })
    .click();
  await expect(od).toHaveCount(0);
  await d
    .getByRole('button', { name: 'Сохранить тренировку', exact: true })
    .click();
  await expect(d.getByRole('alert')).toContainText('другой вкладке');
  await expect(d.getByLabel('Название тренировки')).toHaveValue('Мой черновик');
  await close(p);
  await expect(row(p, 'Вторая вкладка')).toBeVisible();
  await other.close();
});
test('failed sport write preserves every field; a double retry creates exactly one record', async ({
  page: p,
}) => {
  await open(p);
  await p
    .getByRole('button', { name: 'Добавить пробежку', exact: true })
    .click();
  const d = p.getByRole('dialog');
  await expect(d.getByLabel('Название тренировки')).toBeFocused();
  await d.getByLabel('Название тренировки').fill('После ошибки');
  await d.getByLabel('Дистанция, км').fill('5');
  await d.getByLabel('Длительность (мм:сс или чч:мм:сс)').fill('25:00');
  await p.evaluate(() => {
    window.originalSportPut = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'sport')
        throw new DOMException('Тест ошибки сохранения', 'QuotaExceededError');
      return window.originalSportPut.apply(this, args);
    };
  });
  await d
    .getByRole('button', { name: 'Сохранить тренировку', exact: true })
    .click();
  await expect(d.getByRole('alert')).toContainText('Тест ошибки сохранения');
  await expect(d.getByLabel('Дистанция, км')).toHaveValue('5');
  await p.evaluate(() => {
    IDBObjectStore.prototype.put = window.originalSportPut;
  });
  await d
    .getByRole('button', { name: 'Сохранить тренировку', exact: true })
    .evaluate((el) => {
      el.click();
      el.click();
    });
  await expect(d).toHaveCount(0);
  await expect(row(p, 'После ошибки')).toHaveCount(1);
  await p.reload();
  await p.getByRole('button', { name: 'Спорт', exact: true }).click();
  await expect(row(p, 'После ошибки')).toHaveCount(1);
});
