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
const metric = (p, name) =>
  p
    .locator('.finance-summary > div')
    .filter({ has: p.getByText(name, { exact: true }) })
    .locator('strong');
async function createAccount(p, name, balance) {
  await newAccount(p);
  const a = p.locator('#account-create-form');
  await fill(p, a.getByLabel('Название', { exact: true }), name);
  await fill(p, a.getByLabel('Начальный остаток'), balance);
  await fill(p, a.getByLabel('Дата остатка'), '2026-01-01');
  await a.getByRole('button', { name: 'Создать', exact: true }).click();
  await expect(
    p.getByRole('article', { name: `Счёт ${name}`, exact: true }),
  ).toBeVisible();
}
async function close(p) {
  await p
    .getByRole('dialog')
    .getByRole('button', { name: 'Закрыть окно' })
    .click();
  await expect(p.getByRole('dialog')).toHaveCount(0);
}
for (const theme of ['dark', 'light'])
  test(`${theme}: compact entity rows retain context, focus, split repayment, privacy and offline actions`, async ({
    page: p,
    context,
  }) => {
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto('./');
    await p.getByRole('button', { name: 'Финансы', exact: true }).click();
    await createAccount(p, 'Основной', '1000');
    await createAccount(p, 'Резерв', '200');
    await financeSection(p, 'Долги и кредитки');
    await p.getByRole('button', { name: 'Добавить долг', exact: true }).click();
    let d = p.getByRole('dialog');
    await fill(p, d.getByLabel('Название', { exact: true }), 'Кредитка');
    await fill(p, d.getByLabel('Основной долг', { exact: true }), '100');
    await fill(p, d.getByLabel('Начальные проценты'), '5');
    await fill(p, d.getByLabel('Начальные комиссии'), '2');
    await fill(p, d.getByLabel('Дата остатка'), '2026-01-01');
    await fill(p, d.getByLabel('Кредитный лимит'), '300');
    await d.getByRole('button', { name: 'Создать долг', exact: true }).click();
    await expect(d.getByRole('status')).toContainText('Долг сохранён');
    await d
      .getByRole('button', { name: 'Подтвердить платёж', exact: true })
      .click();
    await fill(p, d.getByLabel('Начало периода'), '2026-01-01');
    await fill(p, d.getByLabel('Дата платежа', { exact: true }), '2027-01-01');
    await fill(p, d.getByLabel('Сумма по выписке'), '17');
    await d.getByRole('button', { name: 'Подтвердить обязательство' }).click();
    await expect(d.getByRole('status')).toContainText(
      'Обязательство подтверждено',
    );
    await close(p);
    await financeSection(p, 'Долги и кредитки');
    await expect(
      p
        .getByRole('article', { name: 'Долг Кредитка', exact: true })
        .locator('.entity-payment-status'),
    ).toContainText(/2027-01-01\s+\S/);

    if (theme === 'light')
      await p.getByRole('button', { name: 'Переключить тему' }).click();
    await p.emulateMedia({ reducedMotion: 'reduce' });
    const accountOpen = p.getByRole('button', {
        name: 'Открыть счёт Основной',
        exact: true,
      }),
      debtOpen = p.getByRole('button', {
        name: 'Открыть долг Кредитка',
        exact: true,
      });
    for (const width of [1440, 1024, 760, 480, 320]) {
      await p.setViewportSize({ width, height: 900 });
      expect(
        await p.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
      ).toBeLessThanOrEqual(1);
      const rows = await p.locator('.account-row').evaluateAll((rows) =>
        rows.map((r) => ({
          w: r.clientWidth,
          s: r.scrollWidth,
          h: r.getBoundingClientRect().height,
        })),
      );
      for (const r of rows) {
        expect(r.s - r.w).toBeLessThanOrEqual(1);
        if (width === 1440) expect(r.h).toBeLessThanOrEqual(80);
      }
    }
    await p.setViewportSize({ width: 1440, height: 1000 });
    await financeSection(p, 'Счета');
    await accountOpen.focus();
    await p.keyboard.press('Enter');
    d = p.getByRole('dialog');
    await d.evaluate((el) => (window.originalEntityDialog = el));
    await expect(d.locator('.account-details-balance > strong')).toHaveText(
      '1 000,00 ₽',
    );
    mkdirSync('.artifacts', { recursive: true });
    await p.screenshot({ path: `.artifacts/entity-account-${theme}.png` });
    const top = (await d.boundingBox()).y;
    await d
      .getByRole('button', { name: 'Добавить расход', exact: true })
      .click();
    const accountContext = d.getByRole('banner', { name: 'Выбранный счёт' });
    await expect(accountContext).toContainText('Основной');
    await expect(accountContext).toContainText('1 000,00 ₽');
    await expect(accountContext).toContainText('Списание');
    expect((await d.boundingBox()).y).toBe(top);
    expect(await d.evaluate((el) => el === window.originalEntityDialog)).toBe(
      true,
    );
    await expect(d.locator('.entity-action-body')).toHaveCSS(
      'animation-name',
      'none',
    );
    await fill(p, d.getByLabel('Сумма', { exact: true }), '12');
    for (const width of [1440, 760, 480, 320]) {
      await p.setViewportSize({ width, height: 900 });
      expect(
        await d.evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThanOrEqual(1);
      await d
        .getByRole('button', { name: 'Сохранить операцию', exact: true })
        .scrollIntoViewIfNeeded();
      await expect(
        d.getByRole('button', { name: 'Сохранить операцию', exact: true }),
      ).toBeInViewport();
      await expect(accountContext).toBeInViewport();
    }
    await d.getByRole('button', { name: 'Отмена', exact: true }).click();
    await expect(d.locator('.account-details-balance > strong')).toHaveText(
      '1 000,00 ₽',
    );
    await p.keyboard.press('Escape');
    await expect(accountOpen).toBeFocused();
    await p.setViewportSize({ width: 1440, height: 1000 });
    await financeSection(p, 'Долги и кредитки');
    await debtOpen.click();
    d = p.getByRole('dialog');
    await expect(d.locator('.debt-component-grid')).toContainText('100,00');
    await p.screenshot({ path: `.artifacts/entity-debt-${theme}.png` });
    await d.getByRole('button', { name: 'Погасить', exact: true }).click();
    const debtContext = d.getByRole('banner', { name: 'Выбранный долг' });
    await expect(debtContext).toContainText('107,00');
    await expect(debtContext).toContainText('Погашение');
    await choose(
      p,
      d.getByRole('combobox', { name: 'Счёт списания' }),
      'Основной · RUB',
    );
    await fill(p, d.getByLabel('Сумма погашения, RUB', { exact: true }), '17');
    await expect(d.getByLabel('Комиссии', { exact: true })).toHaveValue('2');
    await expect(d.getByLabel('Проценты', { exact: true })).toHaveValue('5');
    await expect(d.getByLabel('Основной долг', { exact: true })).toHaveValue(
      '10',
    );
    await d
      .getByRole('button', { name: 'Сохранить погашение', exact: true })
      .click();
    await expect(d.getByRole('status')).toContainText('Погашение сохранено');
    await expect(metric(p, 'Активы')).toHaveText('1 183,00 ₽');
    await expect(metric(p, 'Долги')).toHaveText('90,00 ₽');
    await expect(metric(p, 'Расходы за всё время')).toHaveText('0,00 ₽');
    await close(p);
    await expect(debtOpen).toBeFocused();
    await p.getByRole('button', { name: 'Скрыть суммы', exact: true }).click();
    await financeSection(p, 'Счета');
    await accountOpen.click();
    d = p.getByRole('dialog');
    await d
      .getByRole('button', { name: 'Добавить доход', exact: true })
      .click();
    await expect(
      d.getByRole('banner', { name: 'Выбранный счёт' }).locator('b'),
    ).toHaveText('••••••');
    await fill(p, d.getByLabel('Сумма', { exact: true }), '2');
    await d.getByRole('button', { name: 'Проверить пересчёт' }).click();
    await expect(
      d.getByRole('status', { name: 'Результат пересчёта', exact: true }),
    ).not.toContainText('985,00');
    await expect(
      d.getByRole('status', { name: 'Результат пересчёта', exact: true }),
    ).toContainText('••••••');
    await close(p);
    await p.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await context.setOffline(true);
    await p.reload();
    await p.getByRole('button', { name: 'Финансы', exact: true }).click();
    await p
      .getByRole('button', { name: 'Показать суммы', exact: true })
      .click();
    await financeSection(p, 'Долги и кредитки');
    await expect(
      p
        .getByRole('article', { name: 'Долг Кредитка', exact: true })
        .locator('.account-balance'),
    ).toHaveText('90,00 ₽');
    await financeSection(p, 'Счета');
    await accountOpen.click();
    d = p.getByRole('dialog');
    await d
      .getByRole('button', { name: 'Добавить доход', exact: true })
      .click();
    await expect(
      d.getByRole('banner', { name: 'Выбранный счёт' }),
    ).toContainText('983,00');
    await fill(p, d.getByLabel('Сумма', { exact: true }), '2');
    await d
      .getByRole('button', { name: 'Сохранить операцию', exact: true })
      .click();
    await expect(d.getByRole('status')).toContainText('Операция сохранена');
    await expect(d.locator('.account-details-balance > strong')).toHaveText(
      '985,00 ₽',
    );
    expect(errors).toEqual([]);
  });
