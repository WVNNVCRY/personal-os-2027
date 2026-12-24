import { test, expect } from './fixtures';
import { choose, financeSection, newAccount, fill } from './helpers';
import { mkdirSync } from 'node:fs';
const metric = (p, label) =>
  p
    .locator('.finance-summary > div')
    .filter({ has: p.getByText(label, { exact: true }) })
    .locator('strong');
async function open(p) {
  await p.goto('./');
  await p.getByRole('button', { name: 'Финансы', exact: true }).click();
}
for (const theme of ['dark', 'light']) {
  test(`${theme}: short daily forms, comma errors, explicit account, focus and offline persistence`, async ({
    page: p,
    context,
  }) => {
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await open(p);
    if (theme === 'light')
      await p.getByRole('button', { name: 'Переключить тему' }).click();
    await expect(
      p.getByRole('combobox', { name: 'Период журнала' }),
    ).toHaveText('Этот месяц');
    await expect(
      p.getByRole('heading', { name: 'Курсы валют', exact: true }),
    ).toHaveCount(0);
    await expect(p.locator('#account-create-form')).toHaveCount(0);
    await expect(p.locator('#operation-form')).toHaveCount(0);
    await newAccount(p);
    let d = p.getByRole('dialog');
    await expect(d.getByRole('combobox', { name: 'Тип счёта' })).toHaveCount(0);
    await d.getByLabel('Название', { exact: true }).fill('Ежедневный');
    await d.getByLabel('Начальный остаток').fill('1 234,56');
    await d.getByRole('button', { name: 'Создать', exact: true }).click();
    await expect(d).toHaveCount(0);
    await expect(metric(p, 'Активы')).toHaveText('1 234,56 ₽');
    await financeSection(p, 'Журнал');
    const opener = p.getByRole('button', {
      name: 'Добавить операцию',
      exact: true,
    });
    await opener.click();
    d = p.getByRole('dialog');
    const amount = d.getByLabel('Сумма', { exact: true });
    await expect(amount).toBeFocused();
    await expect(d.getByLabel('Описание')).not.toBeVisible();
    await expect(
      d.getByRole('combobox', { name: 'Счёт', exact: true }),
    ).toHaveText('Выберите');
    await amount.fill('25,123');
    await amount.press('Tab');
    await expect(amount).toHaveAttribute('aria-invalid', 'true');
    await expect(d.getByRole('alert')).toContainText('2 знаков');
    await d
      .getByRole('button', { name: 'Сохранить операцию', exact: true })
      .click();
    await expect(d).toBeVisible();
    await expect(amount).toHaveValue('25,123');
    await amount.fill('25,6');
    await choose(
      p,
      d.getByRole('combobox', { name: 'Счёт', exact: true }),
      'Ежедневный · RUB',
    );
    await p.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await context.setOffline(true);
    await d
      .getByRole('button', { name: 'Сохранить операцию', exact: true })
      .click();
    await expect(d).toHaveCount(0);
    await expect(opener).toBeFocused();
    await expect(metric(p, 'Активы')).toHaveText('1 208,96 ₽');
    await expect(metric(p, 'Расходы за всё время')).toHaveText('25,60 ₽');
    await expect(
      p
        .locator('#finance-journal')
        .getByRole('cell', { name: 'Расход', exact: true }),
    ).toHaveCount(1);
    await p.reload();
    await expect(metric(p, 'Активы')).toHaveText('1 208,96 ₽');
    await opener.click();
    d = p.getByRole('dialog');
    for (const width of [1440, 1024, 760, 480, 320]) {
      await p.setViewportSize({ width, height: 900 });
      expect(
        await d.evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThanOrEqual(1);
      await d.getByRole('combobox', { name: 'Тип', exact: true }).click();
      await expect(
        p.getByRole('option', { name: 'Начальный остаток', exact: true }),
      ).toHaveCount(0);
      const menu = await p.getByRole('listbox').boundingBox();
      expect(menu.x).toBeGreaterThanOrEqual(0);
      expect(menu.x + menu.width).toBeLessThanOrEqual(width);
      await p.keyboard.press('Escape');
    }
    await p.setViewportSize({ width: 1440, height: 1000 });
    mkdirSync('.artifacts', { recursive: true });
    await p.screenshot({ path: `.artifacts/finance-daily-${theme}.png` });
    await p.keyboard.press('Escape');
    await expect(d).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

test('comma rates and minimums validate locally; automatic repayment changes cashflow without new expense', async ({
  page: p,
}) => {
  await open(p);
  await newAccount(p);
  let d = p.getByRole('dialog');
  await d.getByLabel('Название', { exact: true }).fill('Карта');
  await d.getByLabel('Начальный остаток').fill('1000');
  await d.getByLabel('Дата остатка').fill('2026-01-01');
  await d.getByRole('button', { name: 'Создать', exact: true }).click();
  await financeSection(p, 'Долги и кредитки');
  await p.getByRole('button', { name: 'Добавить долг', exact: true }).click();
  d = p.getByRole('dialog');
  await d.getByLabel('Название', { exact: true }).fill('Банк');
  await d.getByLabel('Основной долг', { exact: true }).fill('100');
  await d.getByLabel('Дата остатка').fill('2026-01-01');
  await fill(p, d.getByLabel('Начальные проценты'), '5');
  await fill(p, d.getByLabel('Начальные комиссии'), '2');
  await d.getByText('Условия: ставка, лимит и платёж', { exact: true }).click();
  await d.getByLabel('Ставка %', { exact: true }).fill('25,6');
  await choose(
    p,
    d.getByRole('combobox', { name: 'Правило обязательного платежа' }),
    'Процент от общей задолженности',
  );
  const minimum = d.getByLabel('Размер платежа по правилу', { exact: true });
  await minimum.fill('100,1');
  await minimum.press('Tab');
  await expect(minimum).toHaveAttribute('aria-invalid', 'true');
  await d.getByRole('button', { name: 'Создать долг', exact: true }).click();
  await expect(d.getByRole('alert')).toContainText('100');
  await minimum.fill('5,5');
  await d.getByRole('button', { name: 'Создать долг', exact: true }).click();
  await expect(d.getByRole('status')).toContainText('Долг сохранён');
  await d.getByRole('button', { name: 'Редактировать', exact: true }).click();
  await expect(d.getByLabel('Ставка %', { exact: true })).toHaveValue('25,6');
  await d.getByRole('button', { name: 'Отмена', exact: true }).click();
  await d
    .getByRole('button', { name: 'Начислить проценты', exact: true })
    .click();
  await d.getByLabel('Дата', { exact: true }).fill('2026-03-01');
  await d.getByLabel('Сумма', { exact: true }).fill('10');
  await d.getByRole('button', { name: 'Сохранить операцию долга' }).click();
  await expect(d.getByRole('status')).toContainText('Операция сохранена');
  await expect(metric(p, 'Расходы за всё время')).toHaveText('10,00 ₽');
  await d.getByRole('button', { name: 'Погасить', exact: true }).click();
  await choose(
    p,
    d.getByRole('combobox', { name: 'Счёт списания' }),
    'Карта · RUB',
  );
  await expect(
    d.getByLabel('Основной долг', { exact: true }),
  ).not.toBeVisible();
  await expect(d.getByLabel('Списываемая сумма', { exact: true })).toHaveCount(
    0,
  );
  await d.getByLabel('Сумма погашения, RUB', { exact: true }).fill('17');
  await expect(d).toContainText('комиссии 2,00');
  await d
    .getByText('Уточнить распределение по выписке', { exact: true })
    .click();
  await d.getByLabel('Дата', { exact: true }).fill('2026-02-01');
  await expect(d.getByLabel('Проценты', { exact: true })).toHaveValue('5');
  await expect(d.getByLabel('Основной долг', { exact: true })).toHaveValue(
    '10',
  );
  await d
    .getByRole('button', { name: 'Сохранить погашение', exact: true })
    .click();
  await expect(d.getByRole('status')).toContainText('Погашение сохранено');
  await expect(metric(p, 'Долги')).toHaveText('100,00 ₽');
  await expect(metric(p, 'Активы')).toHaveText('983,00 ₽');
  await expect(metric(p, 'Расходы за всё время')).toHaveText('10,00 ₽');
  await expect(metric(p, 'Денежный поток за всё время')).toHaveText('-17,00 ₽');
});
