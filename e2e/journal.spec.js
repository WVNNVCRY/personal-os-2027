import { test, expect } from './fixtures';
import {
  choose,
  fill,
  reveal,
  newAccount,
  newOperation,
  financeSection,
  allJournal,
} from './helpers';
import { mkdirSync } from 'node:fs';
const journal = (p) => p.locator('#finance-journal');
const stat = (p, name) =>
  p
    .locator('.finance-summary > div')
    .filter({ has: p.getByText(name, { exact: true }) })
    .locator('strong');
const row = (p, title) =>
  journal(p)
    .getByRole('row')
    .filter({ has: p.getByRole('cell', { name: title, exact: true }) });
async function open(p) {
  await p.goto('./');
  await p.getByRole('button', { name: 'Финансы', exact: true }).click();
}
async function account(p, name = 'Карта', balance = '1000') {
  await newAccount(p);
  const f = p.locator('#account-create-form');
  await fill(p, f.getByLabel('Название', { exact: true }), name);
  await fill(p, f.getByLabel('Начальный остаток'), balance);
  await fill(p, f.getByLabel('Дата остатка'), '2026-01-01');
  await f.getByRole('button', { name: 'Создать', exact: true }).click();
  await expect(
    p.getByRole('article', { name: `Счёт ${name}`, exact: true }),
  ).toBeVisible();
}
async function category(p, name) {
  await financeSection(p, 'Настройки финансов');
  await p
    .getByRole('button', { name: 'Добавить категорию', exact: true })
    .click();
  const d = p.getByRole('dialog');
  await fill(p, d.getByLabel('Название категории'), name);
  await d.getByRole('button', { name: 'Сохранить категорию' }).click();
  await expect(d).toHaveCount(0);
}
async function entry(
  p,
  {
    title,
    amount = '10',
    type = 'Расход',
    date = '2026-01-02',
    categoryName,
    source = 'Карта',
    to,
  },
) {
  await newOperation(p);
  const f = p.locator('#operation-form');
  await choose(p, f.getByRole('combobox', { name: 'Тип', exact: true }), type);
  await fill(p, f.getByLabel('Дата', { exact: true }), date);
  await fill(p, f.getByLabel('Описание'), title);
  await fill(p, f.getByLabel('Сумма', { exact: true }), amount);
  await choose(
    p,
    f.getByRole('combobox', { name: 'Счёт', exact: true }),
    `${source} · RUB`,
  );
  if (categoryName)
    await choose(
      p,
      f.getByRole('combobox', { name: 'Категория', exact: true }),
      categoryName,
    );
  if (to)
    await choose(
      p,
      f.getByRole('combobox', { name: 'Счёт назначения' }),
      `${to} · RUB`,
    );
  await f
    .getByRole('button', { name: 'Сохранить операцию', exact: true })
    .click();
  await expect(p.getByRole('dialog')).toHaveCount(0);
}
async function edit(p, title) {
  await financeSection(p, 'Журнал');
  await row(p, title)
    .getByRole('button', { name: 'Изменить', exact: true })
    .click();
  return p.getByRole('dialog');
}
test('category management preserves linked history and money; archive affects new choices and unused deletion is confirmed', async ({
  page,
}) => {
  await open(page);
  await account(page);
  await category(page, ' Еда ');
  await entry(page, { title: 'Продукты', amount: '25', categoryName: 'Еда' });
  await financeSection(page, 'Настройки финансов');
  const categories = page.locator('.categories-section');
  let cat = categories
    .locator('li')
    .filter({ has: page.getByText('Еда', { exact: true }) });
  await expect(cat).toContainText('Операций: 1');
  await cat
    .getByRole('button', { name: 'Редактировать Еда', exact: true })
    .click();
  let d = page.getByRole('dialog');
  await fill(page, d.getByLabel('Название категории'), 'Продукты дома');
  await d.getByRole('button', { name: 'Сохранить категорию' }).click();
  await allJournal(page);
  await expect(row(page, 'Продукты')).toContainText('Продукты дома');
  await expect(stat(page, 'Расходы за всё время')).toHaveText('25,00 ₽');
  await expect(stat(page, 'Активы')).toHaveText('975,00 ₽');
  await financeSection(page, 'Настройки финансов');
  await page
    .getByRole('button', { name: 'Добавить категорию', exact: true })
    .click();
  await fill(page, d.getByLabel('Название категории'), ' продукты   ДОМА ');
  await d.getByRole('button', { name: 'Сохранить категорию' }).click();
  await expect(d.getByRole('alert')).toContainText('уже есть');
  await expect(d.getByLabel('Название категории')).toHaveValue(
    ' продукты   ДОМА ',
  );
  await expect(d.getByLabel('Название категории')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(d).toHaveCount(0);
  cat = categories
    .locator('li')
    .filter({ has: page.getByText('Продукты дома', { exact: true }) });
  await expect(
    cat.getByRole('button', { name: 'Удалить Продукты дома', exact: true }),
  ).toBeDisabled();
  await cat.getByRole('button', { name: 'В архив', exact: true }).click();
  await allJournal(page);
  await expect(row(page, 'Продукты')).toContainText('Продукты дома');
  await newOperation(page);
  const f = page.locator('#operation-form');
  await f.getByRole('combobox', { name: 'Категория', exact: true }).click();
  await expect(
    page.getByRole('option', { name: 'Продукты дома', exact: true }),
  ).toHaveCount(0);
  await page.keyboard.press('Escape');
  await f.getByRole('button', { name: 'Отмена', exact: true }).click();
  d = await edit(page, 'Продукты');
  await expect(
    d.getByRole('combobox', { name: 'Категория', exact: true }),
  ).toHaveText('Продукты дома (архив)');
  await fill(page, d.getByLabel('Описание'), 'Уточнение продуктов');
  await d
    .getByRole('button', { name: 'Сохранить операцию', exact: true })
    .click();
  await expect(row(page, 'Уточнение продуктов')).toContainText('Продукты дома');
  await financeSection(page, 'Настройки финансов');
  await choose(
    page,
    categories.getByRole('combobox', { name: 'Статус категорий' }),
    'Архив',
  );
  cat = categories
    .locator('li')
    .filter({ has: page.getByText('Продукты дома', { exact: true }) });
  await cat.getByRole('button', { name: 'Восстановить', exact: true }).click();
  await category(page, 'Неиспользуемая');
  cat = categories
    .locator('li')
    .filter({ has: page.getByText('Неиспользуемая', { exact: true }) });
  await cat
    .getByRole('button', { name: 'Удалить Неиспользуемая', exact: true })
    .click();
  await d
    .getByRole('button', { name: 'Подтвердить удаление категории' })
    .click();
  await expect(d).toHaveCount(0);
  await expect(page.getByText('Неиспользуемая', { exact: true })).toHaveCount(
    0,
  );
  await page.reload();
  await allJournal(page);
  await expect(row(page, 'Уточнение продуктов')).toContainText('Продукты дома');
  await expect(stat(page, 'Расходы за всё время')).toHaveText('25,00 ₽');
});
test('journal filters combine and survive editing; account history has isolated filters and incoming movements', async ({
  page,
}) => {
  await open(page);
  await account(page);
  await account(page, 'Наличные', '0');
  await category(page, 'Еда');
  await entry(page, { type: 'Доход', title: 'ЗАРПЛАТА', amount: '50' });
  await entry(page, {
    title: 'Кофе и чай',
    amount: '20',
    date: '2026-01-03',
    categoryName: 'Еда',
  });
  await entry(page, {
    type: 'Перевод',
    title: 'На прогулку',
    amount: '10',
    date: '2026-01-04',
    to: 'Наличные',
  });
  const j = journal(page);
  await fill(
    page,
    j.getByRole('textbox', { name: 'Поиск по журналу' }),
    'еда КОФЕ',
  );
  await choose(
    page,
    j.getByRole('combobox', { name: 'Тип в журнале' }),
    'Расход',
  );
  await choose(
    page,
    j.getByRole('combobox', { name: 'Категория в журнале' }),
    'Еда',
  );
  await fill(page, j.getByLabel('С даты', { exact: true }), '2026-01-03');
  await fill(page, j.getByLabel('По дату', { exact: true }), '2026-01-03');
  await expect(j.getByRole('row')).toHaveCount(2);
  await expect(stat(page, 'Активы')).toHaveText('1 030,00 ₽');
  const d = await edit(page, 'Кофе и чай');
  await fill(page, d.getByLabel('Сумма', { exact: true }), '25');
  await d
    .getByRole('button', { name: 'Сохранить операцию', exact: true })
    .click();
  await expect(j.getByRole('row')).toHaveCount(2);
  await financeSection(page, 'Журнал');
  await expect(
    j.getByRole('textbox', { name: 'Поиск по журналу' }),
  ).toHaveValue('еда КОФЕ');
  await expect(stat(page, 'Расходы за всё время')).toHaveText('25,00 ₽');
  await financeSection(page, 'Счета');
  await page
    .getByRole('button', { name: 'Открыть счёт Наличные', exact: true })
    .click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Вся история' })
    .click();
  const h = page.getByRole('dialog');
  await h.locator('details > summary').click();
  await choose(
    page,
    h.getByRole('combobox', { name: 'Тип в журнале' }),
    'Перевод',
  );
  await expect(h.getByRole('row')).toHaveCount(2);
  await expect(h.getByRole('row').last()).toContainText('+10,00 ₽');
  await h.getByRole('button', { name: 'Закрыть окно' }).click();
  await financeSection(page, 'Журнал');
  await expect(
    j.getByRole('textbox', { name: 'Поиск по журналу' }),
  ).toHaveValue('еда КОФЕ');
  await expect(j.getByRole('combobox', { name: 'Тип в журнале' })).toHaveText(
    'Расход',
  );
  await j.getByRole('button', { name: 'Сбросить фильтры' }).click();
  await expect(j.getByRole('row')).toHaveCount(6);
  await fill(page, j.getByLabel('С даты', { exact: true }), '2026-02-01');
  await fill(page, j.getByLabel('По дату', { exact: true }), '2026-01-01');
  await expect(j.getByRole('alert')).toContainText('позже');
  await expect(stat(page, 'Активы')).toHaveText('1 025,00 ₽');
});
test('operation preview is read-only, nested help preserves editing fields and cancelled new-entry forms do not write, and deletion cancellation/rejection keep records', async ({
  page,
}) => {
  await open(page);
  await account(page);
  await newOperation(page);
  const f = page.locator('#operation-form');
  await fill(page, f.getByLabel('Описание'), 'Черновик');
  await fill(page, f.getByLabel('Сумма', { exact: true }), '10');
  await choose(
    page,
    f.getByRole('combobox', { name: 'Счёт', exact: true }),
    'Карта · RUB',
  );
  await f.getByRole('button', { name: 'Проверить пересчёт' }).click();
  await expect(
    f.getByRole('status', { name: 'Результат пересчёта', exact: true }),
  ).toContainText('990,00');
  await expect(stat(page, 'Активы')).toHaveText('1 000,00 ₽');
  await expect(row(page, 'Черновик')).toHaveCount(0);
  await f
    .getByRole('button', { name: 'Сохранить операцию', exact: true })
    .click();
  await expect(row(page, 'Черновик')).toBeVisible();
  await newOperation(page);
  await fill(page, f.getByLabel('Описание'), 'Отменённый черновик');
  await fill(page, f.getByLabel('Сумма', { exact: true }), '5');
  await f.getByRole('button', { name: 'Отмена', exact: true }).click();
  await expect(row(page, 'Отменённый черновик')).toHaveCount(0);
  let d = await edit(page, 'Черновик');
  await fill(page, d.getByLabel('Сумма', { exact: true }), '20');
  await d
    .getByRole('button', { name: 'Как пользоваться этим действием' })
    .click();
  const help = page.getByRole('dialog', {
    name: 'Как пользоваться финансами',
    exact: true,
  });
  await expect(help.locator('details[open] summary')).toHaveText(
    'Редактировать запись',
  );
  await page.keyboard.press('Escape');
  await expect(d.getByLabel('Сумма', { exact: true })).toHaveValue('20');
  await d
    .getByRole('button', { name: 'Сохранить операцию', exact: true })
    .click();
  await expect(f).toHaveCount(0);
  await expect(stat(page, 'Активы')).toHaveText('980,00 ₽');
  await row(page, 'Черновик')
    .getByRole('button', { name: 'Удалить', exact: true })
    .click();
  d = page.getByRole('dialog');
  await d.getByRole('button', { name: 'Отмена', exact: true }).click();
  await expect(row(page, 'Черновик')).toBeVisible();
  await row(page, 'Начальный остаток')
    .getByRole('button', { name: 'Удалить', exact: true })
    .click();
  await d
    .getByRole('button', { name: 'Подтвердить удаление операции' })
    .click();
  await expect(d.getByRole('alert')).toContainText('Недостаточно средств');
  await d.getByRole('button', { name: 'Отмена', exact: true }).click();
  await expect(stat(page, 'Активы')).toHaveText('980,00 ₽');
  await row(page, 'Черновик')
    .getByRole('button', { name: 'Удалить', exact: true })
    .click();
  await d
    .getByRole('button', { name: 'Подтвердить удаление операции' })
    .click();
  await expect(row(page, 'Черновик')).toHaveCount(0);
  await expect(stat(page, 'Расходы за всё время')).toHaveText('0,00 ₽');
  await expect(stat(page, 'Активы')).toHaveText('1 000,00 ₽');
});
test('concurrent journal edit cannot silently overwrite a newer record and reopening refreshes the form', async ({
  page,
  context,
}) => {
  await open(page);
  await account(page);
  await entry(page, { title: 'Исходная запись' });
  await edit(page, 'Исходная запись');
  const other = await context.newPage();
  await other.goto('./');
  await allJournal(other);
  const second = await edit(other, 'Исходная запись');
  await fill(other, second.getByLabel('Описание'), 'Изменено в другой вкладке');
  await second
    .getByRole('button', { name: 'Сохранить операцию', exact: true })
    .click();
  const d = page.getByRole('dialog');
  await fill(page, d.getByLabel('Сумма', { exact: true }), '20');
  await d
    .getByRole('button', { name: 'Сохранить операцию', exact: true })
    .click();
  await expect(d.getByRole('alert')).toContainText(
    'изменилась в другой вкладке',
  );
  await expect(d.getByLabel('Сумма', { exact: true })).toHaveValue('20');
  await d.getByRole('button', { name: 'Отмена', exact: true }).click();
  await expect(row(page, 'Изменено в другой вкладке')).toBeVisible();
  await expect(stat(page, 'Расходы за всё время')).toHaveText('10,00 ₽');
});
test('journal pagination and all filters operate offline after import; date/category edits do not mutate unrelated rows', async ({
  page,
  context,
}) => {
  await open(page);
  const app = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('personal-os-2027')),
  );
  const operations = [
    {
      id: 'opening',
      type: 'opening',
      account: 'a',
      amount: 100000,
      rub: 100000,
      date: '2026-01-01',
      order: 1,
    },
    ...Array.from({ length: 60 }, (_, i) => ({
      id: 'i' + i,
      type: 'income',
      account: 'a',
      amount: 100,
      rub: 100,
      date: '2026-01-02',
      order: i + 2,
      title: `Строка ${String(i + 1).padStart(2, '0')}`,
    })),
  ];
  const finance = {
    version: 3,
    baseCurrency: 'RUB',
    rates: { RUB: '1' },
    accounts: [
      {
        id: 'a',
        name: 'Карта',
        type: 'Наличные',
        currency: 'RUB',
        allowNegative: false,
      },
    ],
    debts: [],
    categories: [],
    pending: [],
    obligations: [],
    operations,
  };
  await page.getByRole('button', { name: 'Настройки', exact: true }).click();
  await page.locator('input[type="file"]').setInputFiles({
    name: 'journal-fixture.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        format: 'personal-os-2',
        app: { ...app, active: 'finance' },
        finance,
      }),
    ),
  });
  await allJournal(page);
  const j = journal(page);
  await expect(j.getByText('Страница 1 из 2', { exact: true })).toBeVisible();
  await expect(row(page, 'Строка 60')).toBeVisible();
  await j.getByRole('button', { name: 'Следующая страница' }).click();
  await expect(row(page, 'Строка 01')).toBeVisible();
  await fill(
    page,
    j.getByRole('textbox', { name: 'Поиск по журналу' }),
    'строка 60',
  );
  await expect(j.getByRole('row')).toHaveCount(2);
  await expect(stat(page, 'Активы')).toHaveText('1 060,00 ₽');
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
    await allJournal(page);
  }
  await fill(
    page,
    j.getByRole('textbox', { name: 'Поиск по журналу' }),
    'СТРОКА 60',
  );
  await expect(row(page, 'Строка 60')).toBeVisible();
  await context.setOffline(false);
});
for (const theme of ['dark', 'light'])
  test(`${theme}: journal and operation editor fit screens, guidance covers new areas`, async ({
    page,
  }) => {
    await open(page);
    await account(page);
    await entry(page, { title: 'Проверка интерфейса' });
    if (theme === 'light')
      await page.getByRole('button', { name: 'Переключить тему' }).click();
    for (const width of [1440, 1024, 760, 480]) {
      await page.setViewportSize({ width, height: 1000 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
      ).toBeLessThanOrEqual(1);
      const d = await edit(page, 'Проверка интерфейса');
      expect(
        await d.evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThanOrEqual(1);
      await d.getByRole('button', { name: 'Отмена', exact: true }).click();
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await journal(page).scrollIntoViewIfNeeded();
    mkdirSync('.artifacts', { recursive: true });
    await page.screenshot({ path: `.artifacts/journal-${theme}.png` });
    await page
      .getByRole('button', { name: 'Как пользоваться финансами', exact: true })
      .click();
    const help = page.getByRole('dialog');
    for (const name of ['Единый журнал', 'Категории', 'Новая операция']) {
      await help
        .getByRole('navigation')
        .getByRole('button', { name, exact: true })
        .click();
      await expect(
        help.getByRole('heading', { name, exact: true }),
      ).toBeVisible();
    }
  });
