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
const stat = (p, name) =>
  p
    .locator('.finance-summary > div')
    .filter({ has: p.getByText(name, { exact: true }) })
    .locator('strong');
const row = (p, title) =>
  p
    .locator('#finance-journal')
    .getByRole('row')
    .filter({ has: p.getByRole('cell', { name: title, exact: true }) });
async function setup(p) {
  await p.goto('./');
  await p.getByRole('button', { name: 'Финансы', exact: true }).click();
  await newAccount(p);
  const a = p.locator('#account-create-form');
  await fill(p, a.getByLabel('Название', { exact: true }), 'Основной');
  await fill(p, a.getByLabel('Начальный остаток'), '1000');
  await fill(p, a.getByLabel('Дата остатка'), '2026-01-01');
  await a.getByRole('button', { name: 'Создать', exact: true }).click();
  await expect(stat(p, 'Активы')).toHaveText('1 000,00 ₽');
  await newOperation(p);
  const f = p.locator('#operation-form');
  await fill(p, f.getByLabel('Описание'), 'Покупка');
  await fill(p, f.getByLabel('Дата', { exact: true }), '2026-01-02');
  await fill(p, f.getByLabel('Сумма', { exact: true }), '10');
  await choose(
    p,
    f.getByRole('combobox', { name: 'Счёт', exact: true }),
    'Основной · RUB',
  );
  await f
    .getByRole('button', { name: 'Сохранить операцию', exact: true })
    .click();
  await expect(row(p, 'Покупка')).toBeVisible();
}
for (const theme of ['dark', 'light'])
  test(`${theme}: anchored journal review validates before saving, preserves filters and focus, and works offline with reduced motion`, async ({
    page: p,
    context,
  }) => {
    await setup(p);
    if (theme === 'light')
      await p.getByRole('button', { name: 'Переключить тему' }).click();
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    const j = p.locator('#finance-journal');
    if (theme === 'dark') {
      // DS §04: Canvas 950, Surface 925, Subtle 875. Input uses Surface.
      const root = p.locator('html');
      const search = j.getByRole('textbox', { name: 'Поиск по журналу' });
      await expect(root).toHaveAttribute('data-theme', 'dark');
      for (const [element, role, hex] of [
        [p.locator('body'), 'canvas', '#14161b'],
        [p.locator('.finance-summary'), 'surface', '#1e2025'],
        [p.locator('.sidebar'), 'subtle', '#252830'],
        [search, 'surface', '#1e2025'],
      ]) {
        const token = `--color-background-${role}`;
        const value = await root.evaluate(
          (el, name) => getComputedStyle(el).getPropertyValue(name).trim(),
          token,
        );
        expect(value.toLowerCase(), token).toBe(hex);
        const channels = [1, 3, 5].map((i) =>
          parseInt(value.slice(i, i + 2), 16),
        );
        expect(
          Math.max(...channels) - Math.min(...channels),
        ).toBeLessThanOrEqual(10);
        await expect(element).toHaveCSS(
          'background-color',
          `rgb(${channels.join(', ')})`,
        );
      }
    }
    await fill(
      p,
      j.getByRole('textbox', { name: 'Поиск по журналу' }),
      'ПОКУПКА',
    );
    const opener = row(p, 'Покупка').getByRole('button', {
      name: 'Изменить',
      exact: true,
    });
    await opener.click();
    const d = p.getByRole('dialog', { name: 'Изменить операцию' }),
      original = d.getByRole('banner', { name: 'Исходная запись' }),
      review = d.getByRole('complementary', { name: 'Результат пересчёта' });
    // The review becomes a live status after successful validation.
    await expect(original).toContainText('10,00');
    await fill(p, d.getByLabel('Сумма', { exact: true }), '20');
    await d.getByRole('button', { name: 'Проверить пересчёт' }).click();
    await expect(d.getByRole('status')).toContainText('990,00');
    await expect(d.getByRole('status')).toContainText('980,00');
    await expect(stat(p, 'Активы')).toHaveText('990,00 ₽');
    await expect(original).toContainText('10,00');
    await fill(p, d.getByLabel('Сумма', { exact: true }), '5000');
    await expect(d.getByRole('status')).toHaveCount(0);
    await expect(review).toContainText('Проверьте пересчёт ещё раз');
    await d.getByRole('button', { name: 'Проверить пересчёт' }).click();
    await expect(d.getByRole('alert')).toContainText('Недостаточно средств');
    await expect(d.getByRole('status')).toHaveCount(0);
    await fill(p, d.getByLabel('Сумма', { exact: true }), '20');
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await d.getByRole('button', { name: 'Проверить пересчёт' }).click();
    await expect(d.getByRole('status')).toHaveCSS('animation-name', 'none');
    for (const width of [1440, 760, 480, 320]) {
      await p.setViewportSize({ width, height: 900 });
      expect(
        await d.evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThanOrEqual(1);
      const save = d.getByRole('button', {
        name: 'Сохранить операцию',
        exact: true,
      });
      await save.scrollIntoViewIfNeeded();
      await expect(save).toBeInViewport();
    }
    await p.setViewportSize({ width: 1440, height: 1000 });
    mkdirSync('.artifacts', { recursive: true });
    await p.screenshot({ path: `.artifacts/operation-review-${theme}.png` });
    await p.keyboard.press('Escape');
    await expect(d).toHaveCount(0);
    await expect(opener).toBeFocused();
    await expect(stat(p, 'Активы')).toHaveText('990,00 ₽');
    await opener.click();
    await fill(p, d.getByLabel('Сумма', { exact: true }), '20');
    await d.getByRole('button', { name: 'Проверить пересчёт' }).focus();
    await p.keyboard.press('Enter');
    await expect(d.getByRole('status')).toContainText('980,00');
    await d
      .getByRole('button', { name: 'Сохранить операцию', exact: true })
      .click();
    await expect(d).toHaveCount(0);
    await expect(opener).toBeFocused();
    await expect(j.getByRole('status')).toContainText('Остатки пересчитаны');
    await expect(
      j.getByRole('textbox', { name: 'Поиск по журналу' }),
    ).toHaveValue('ПОКУПКА');
    await expect(stat(p, 'Активы')).toHaveText('980,00 ₽');
    await p.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await context.setOffline(true);
    await p.reload();
    await p.getByRole('button', { name: 'Финансы', exact: true }).click();
    await allJournal(p);
    await expect(stat(p, 'Активы')).toHaveText('980,00 ₽');
    await row(p, 'Покупка')
      .getByRole('button', { name: 'Изменить', exact: true })
      .click();
    await fill(p, d.getByLabel('Сумма', { exact: true }), '30');
    await d.getByRole('button', { name: 'Проверить пересчёт' }).click();
    await expect(d.getByRole('status')).toContainText('970,00');
    await d
      .getByRole('button', { name: 'Сохранить операцию', exact: true })
      .click();
    await expect(stat(p, 'Активы')).toHaveText('970,00 ₽');
    expect(errors).toEqual([]);
  });
test('repayment review validates splits, clears stale quotes and keeps principal out of expenses', async ({
  page: p,
}) => {
  await setup(p);
  await financeSection(p, 'Долги и кредитки');
  await p.getByRole('button', { name: 'Добавить долг', exact: true }).click();
  let d = p.getByRole('dialog');
  await fill(p, d.getByLabel('Название', { exact: true }), 'Кредитка');
  await fill(p, d.getByLabel('Основной долг', { exact: true }), '100');
  await fill(p, d.getByLabel('Дата остатка'), '2026-01-01');
  await fill(p, d.getByLabel('Кредитный лимит'), '200');
  await d.getByRole('button', { name: 'Создать долг', exact: true }).click();
  await expect(d.getByRole('status')).toContainText('Долг сохранён');
  await d.getByRole('button', { name: 'Закрыть окно' }).click();
  await newOperation(p);
  const f = p.locator('#operation-form');
  await choose(
    p,
    f.getByRole('combobox', { name: 'Тип', exact: true }),
    'Погашение',
  );
  const r = p.locator('.repayment-editor');
  await choose(
    p,
    r.getByRole('combobox', { name: 'Долг', exact: true }),
    'Кредитка · RUB',
  );
  await choose(
    p,
    r.getByRole('combobox', { name: 'Счёт списания' }),
    'Основной · RUB',
  );
  await fill(p, r.getByLabel('Сумма погашения, RUB', { exact: true }), '20');
  await r
    .getByRole('button', { name: 'Сохранить погашение', exact: true })
    .click();
  await expect(row(p, 'Погашение долга')).toBeVisible();
  await row(p, 'Погашение долга')
    .getByRole('button', { name: 'Изменить', exact: true })
    .click();
  d = p.getByRole('dialog', { name: 'Изменить операцию' });
  await fill(p, d.getByLabel('Сумма погашения, RUB', { exact: true }), '30');
  await d.getByRole('button', { name: 'Проверить пересчёт' }).click();
  await expect(d.getByRole('status')).toContainText('960,00');
  await expect(stat(p, 'Активы')).toHaveText('970,00 ₽');
  await expect(stat(p, 'Долги')).toHaveText('80,00 ₽');
  await fill(p, d.getByLabel('Основной долг', { exact: true }), '31');
  await expect(d.getByRole('status')).toHaveCount(0);
  await d.getByRole('button', { name: 'Проверить пересчёт' }).click();
  await expect(d.getByRole('alert')).toBeVisible();
  await fill(p, d.getByLabel('Основной долг', { exact: true }), '30');
  await d.getByRole('button', { name: 'Проверить пересчёт' }).click();
  await expect(d.getByRole('status')).toContainText('70,00');
  await d
    .getByRole('button', { name: 'Сохранить погашение', exact: true })
    .click();
  await expect(d).toHaveCount(0);
  await expect(stat(p, 'Долги')).toHaveText('70,00 ₽');
  await expect(stat(p, 'Активы')).toHaveText('960,00 ₽');
  await expect(stat(p, 'Расходы за всё время')).toHaveText('10,00 ₽');
});
test('external edits invalidate the displayed calculation and cannot be overwritten by a stale journal form', async ({
  page: p,
  context,
}) => {
  await setup(p);
  await row(p, 'Покупка')
    .getByRole('button', { name: 'Изменить', exact: true })
    .click();
  const d = p.getByRole('dialog', { name: 'Изменить операцию' });
  await fill(p, d.getByLabel('Сумма', { exact: true }), '20');
  await d.getByRole('button', { name: 'Проверить пересчёт' }).click();
  await expect(d.getByRole('status')).toContainText('980,00');
  const other = await context.newPage();
  await other.goto('./');
  await other.getByRole('button', { name: 'Финансы', exact: true }).click();
  await allJournal(other);
  await row(other, 'Покупка')
    .getByRole('button', { name: 'Изменить', exact: true })
    .click();
  const otherDialog = other.getByRole('dialog', { name: 'Изменить операцию' });
  await fill(p, otherDialog.getByLabel('Сумма', { exact: true }), '30');
  await otherDialog
    .getByRole('button', { name: 'Сохранить операцию', exact: true })
    .click();
  await expect(otherDialog).toHaveCount(0);
  await expect(d.getByRole('status')).toHaveCount(0);
  await expect(
    d.getByRole('complementary', { name: 'Результат пересчёта' }),
  ).toContainText('Данные изменились');
  await expect(d.getByLabel('Сумма', { exact: true })).toHaveValue('20');
  await d
    .getByRole('button', { name: 'Сохранить операцию', exact: true })
    .click();
  await expect(d.getByRole('alert')).toContainText('другой вкладке');
  await expect(stat(p, 'Активы')).toHaveText('970,00 ₽');
  await other.close();
});
