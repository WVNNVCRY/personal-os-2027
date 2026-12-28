import { test, expect } from './fixtures';

import {
  readFinanceSnapshot,
  allJournal,
  choose,
  fill,
  newAccount,
  newOperation,
  financeSection,
} from './helpers';

test('R20 F7.13–14 consent, cancellation, group and reload', async ({
  page,
}) => {
  await page.goto('./');
  const finance = () =>
    page.getByRole('button', { name: 'Финансы', exact: true }).click();
  await finance();
  await newAccount(page);
  const a = page.locator('#account-create-form');
  await fill(page, a.getByLabel('Название', { exact: true }), 'Основной');
  await fill(page, a.getByLabel('Начальный остаток'), '1400');
  await fill(page, a.getByLabel('Дата остатка'), '2026-01-01');
  await a.getByRole('button', { name: 'Создать', exact: true }).click();
  await expect(
    page.getByRole('article', { name: 'Счёт Основной' }),
  ).toBeVisible();
  for (const amount of ['500', '300']) {
    await newOperation(page);
    const f = page.locator('#operation-form');
    await fill(page, f.getByLabel('Описание'), 'Расход ' + amount);
    await fill(page, f.getByLabel('Дата', { exact: true }), '2026-01-02');
    await fill(page, f.getByLabel('Сумма', { exact: true }), amount);
    await choose(
      page,
      f.getByRole('combobox', { name: 'Счёт', exact: true }),
      'Основной · RUB',
    );
    await f.getByRole('button', { name: 'Проверить пересчёт' }).click();
    const side = f.locator('[data-valuation]');
    await expect(side).toContainText('Нет оценки USD');
    if (amount === '500') {
      await side.getByRole('textbox').fill('100');
      await side.getByRole('checkbox').check();
    }
    await f
      .getByRole('button', { name: 'Сохранить операцию', exact: true })
      .click();
    await expect(f).toBeHidden();
  }
  await page.reload();
  await finance();
  await financeSection(page, 'Настройки финансов');
  const group = page
    .locator('section')
    .filter({
      has: page.getByRole('heading', { name: 'Исторические оценки в USD' }),
    })
    .last();
  await expect(group).toContainText('5,00 USD');
  const side = group.locator('[data-valuation]');
  await expect(side).toHaveCount(2);
  for (const item of await side.all()) {
    await item.getByRole('textbox').fill('100');
    await item.getByRole('checkbox').check();
  }
  await group.getByRole('button', { name: 'Отменить выбор' }).click();
  await expect(group.getByRole('checkbox', { checked: true })).toHaveCount(0);
  for (const item of await side.all()) await item.getByRole('checkbox').check();
  await group
    .getByRole('button', { name: /Подтвердить выбранные оценки/ })
    .click();
  await expect(side).toHaveCount(0);
  await page.reload();
  await finance();
  await financeSection(page, 'Настройки финансов');
  await expect(group).toContainText('3,00 USD');
  await expect(group).toContainText('5,00 USD');
});

const transferTitle = 'Проверка исторического перевода';
const firstDate = '2026-01-02';
const revisedDate = '2026-01-03';
const financeButton = (page) =>
  page.getByRole('button', { name: 'Финансы', exact: true });
const destination = (form) =>
  form.getByRole('combobox', { name: 'Счёт назначения', exact: true });
const received = (form) => form.getByLabel('Получено при переводе');
const missing = (form, currency) =>
  form.locator('[data-valuation]').filter({
    has: form.page().locator('legend').filter({ hasText: currency }),
  });

async function preview(form) {
  await form
    .getByRole('button', { name: 'Проверить пересчёт', exact: true })
    .click();
  await expect(
    form.getByRole('status', { name: 'Результат пересчёта', exact: true }),
  ).toBeVisible();
}

async function consent(form, currency, date, usd, expected) {
  const side = missing(form, currency);
  await expect(side).toHaveCount(1);
  await expect(side.locator('legend')).toContainText(date);
  await side.getByLabel('RUB за 1 USD').fill(usd);
  if (currency === 'EUR') await side.getByLabel('RUB за 1 EUR').fill('110');
  const confirm = side.getByRole('checkbox');
  await expect(confirm).not.toBeChecked();
  await expect(side).toContainText(expected);
  await confirm.check();
  await expect(confirm).toBeChecked();
}

// All writes use the editor. Read the persisted evidence independently of the preview.
async function savedTransfer(page) {
  const dialog = page.getByRole('dialog', { name: 'Изменить операцию' });
  const form = page.locator(
    '#operation-edit-form:visible, #operation-form:visible',
  );
  await form
    .getByRole('button', { name: 'Сохранить операцию', exact: true })
    .click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.reload();
  await financeButton(page).click();
  await allJournal(page);
  const row = page
    .locator('#finance-journal')
    .getByRole('row')
    .filter({
      has: page.getByRole('cell', { name: transferTitle, exact: true }),
    });
  await expect(row).toHaveCount(1);
  const data = await readFinanceSnapshot(page);
  const transfers = data.operations.filter((o) => o.type === 'transfer');
  expect(transfers).toHaveLength(1);
  const operation = transfers[0];
  expect(operation).toMatchObject({
    title: transferTitle,
    amount: 30000,
    received: 300,
  });
  await row.getByRole('button', { name: 'Изменить', exact: true }).click();
  await expect(dialog).toBeVisible();
  return { operation, dialog, accounts: data.accounts };
}

async function confirmedTransfer(page) {
  await page.goto('./');
  await financeButton(page).click();
  // Foreign opening balances need reference rates. Keep them distinct
  // from both historical confirmations to detect accidental repricing.
  await financeSection(page, 'Настройки финансов');
  await choose(
    page,
    page.getByRole('combobox', { name: 'Режим курсов' }),
    'Вручную',
  );
  const manual = page.locator('form').filter({
    has: page.getByRole('heading', { name: 'Ручные курсы к RUB', exact: true }),
  });
  await fill(page, manual.getByLabel('1 USD, RUB'), '115');
  await fill(page, manual.getByLabel('1 EUR, RUB'), '125');
  await manual
    .getByRole('button', { name: 'Сохранить курсы', exact: true })
    .click();
  await expect(page.getByLabel('Курс EUR к RUB', { exact: true })).toHaveText(
    '125,00 RUB',
  );
  for (const currency of ['RUB', 'EUR', 'USD']) {
    await newAccount(page);
    const form = page.locator('#account-create-form');
    await fill(page, form.getByLabel('Название', { exact: true }), currency);
    await choose(
      page,
      form.getByRole('combobox', { name: 'Валюта', exact: true }),
      currency,
    );
    await fill(page, form.getByLabel('Начальный остаток'), '1000');
    await fill(page, form.getByLabel('Дата остатка'), '2026-01-01');
    await form.getByRole('button', { name: 'Создать', exact: true }).click();
    await expect(
      page.getByRole('article', { name: 'Счёт ' + currency, exact: true }),
    ).toBeVisible();
  }
  await newOperation(page);
  const f = page.locator('#operation-form');
  await choose(
    page,
    f.getByRole('combobox', { name: 'Тип', exact: true }),
    'Перевод',
  );
  await fill(page, f.getByLabel('Описание'), transferTitle);
  await fill(page, f.getByLabel('Дата', { exact: true }), firstDate);
  await choose(
    page,
    f.getByRole('combobox', { name: 'Счёт', exact: true }),
    'RUB · RUB',
  );
  await choose(page, destination(f), 'EUR · EUR');
  await fill(page, f.getByLabel('Сумма', { exact: true }), '300');
  await fill(page, received(f), '3');
  await preview(f);
  await consent(f, 'RUB', firstDate, '100', '3,00 USD');
  await consent(f, 'EUR', firstDate, '100', '3,30 USD');
  const saved = await savedTransfer(page);
  const { operation: o, accounts } = saved;
  expect(o).toMatchObject({
    date: firstDate,
    account: accounts.find((a) => a.currency === 'RUB').id,
    to: accounts.find((a) => a.currency === 'EUR').id,
    usd: 300,
  });
  expect(o.valuations.amount.USD).toMatchObject({
    source: 'manual-historical',
    date: firstDate,
    value: 300,
    fact: {
      id: o.id,
      date: firstDate,
      side: 'amount',
      amount: 30000,
      currency: 'RUB',
      entity: o.account,
    },
    rates: { RUB: '1', USD: '100' },
  });
  expect(o.valuations.received.USD).toMatchObject({
    source: 'manual-historical',
    date: firstDate,
    value: 330,
    fact: {
      id: o.id,
      date: firstDate,
      side: 'received',
      amount: 300,
      currency: 'EUR',
      entity: o.to,
    },
    rates: { EUR: '110', USD: '100' },
  });
  return saved;
}

test('R20 F-05 F7.14 date change invalidates both sides until explicit reconfirmation', async ({
  page,
}) => {
  const { operation: original, dialog } = await confirmedTransfer(page);
  await fill(page, dialog.getByLabel('Дата', { exact: true }), revisedDate);
  await preview(dialog);
  await expect(dialog.locator('[data-valuation]')).toHaveCount(2);
  await expect(
    dialog.locator('[data-valuation]').getByRole('checkbox', { checked: true }),
  ).toHaveCount(0);
  await missing(dialog, 'RUB').getByLabel('RUB за 1 USD').fill('120');
  await expect(missing(dialog, 'RUB')).toContainText('2,50 USD');
  const { operation: pending } = await savedTransfer(page);
  expect(pending).toMatchObject({
    id: original.id,
    date: revisedDate,
    account: original.account,
    to: original.to,
    order: original.order,
  });
  expect(pending.usd).toBeUndefined();
  expect(pending.valuations.amount?.USD).toBeUndefined();
  expect(pending.valuations.received?.USD).toBeUndefined();
  await preview(dialog);
  await expect(dialog.locator('[data-valuation]')).toHaveCount(2);
  await consent(dialog, 'RUB', revisedDate, '120', '2,50 USD');
  await consent(dialog, 'EUR', revisedDate, '120', '2,75 USD');
  const { operation: final } = await savedTransfer(page);
  expect(final).toMatchObject({
    id: original.id,
    date: revisedDate,
    account: original.account,
    to: original.to,
    usd: 250,
  });
  for (const [side, value] of [
    ['amount', 250],
    ['received', 275],
  ]) {
    expect(final.valuations[side].USD).toEqual({
      ...original.valuations[side].USD,
      date: revisedDate,
      value,
      rates: { ...original.valuations[side].USD.rates, USD: '120' },
      fact: { ...original.valuations[side].USD.fact, date: revisedDate },
    });
  }
});

test('R20 F-05 F7.14 currency edit preserves source and requires fresh consent on return from direct USD', async ({
  page,
}) => {
  const {
    operation: original,
    dialog,
    accounts,
  } = await confirmedTransfer(page);
  await choose(page, destination(dialog), 'USD · USD');
  await fill(page, received(dialog), '3');
  await preview(dialog);
  await expect(dialog.locator('[data-valuation]')).toHaveCount(0);
  await expect(dialog.getByText(/Зачисление.*3,00 USD/)).toBeVisible();
  const { operation: direct } = await savedTransfer(page);
  expect(direct).toMatchObject({
    id: original.id,
    date: firstDate,
    account: original.account,
    to: accounts.find((a) => a.currency === 'USD').id,
    usd: 300,
  });
  expect(direct.valuations.received?.USD).toBeUndefined();
  expect(direct.valuations.amount).toEqual(original.valuations.amount);
  await choose(page, destination(dialog), 'EUR · EUR');
  await fill(page, received(dialog), '3');
  await preview(dialog);
  await expect(dialog.locator('[data-valuation]')).toHaveCount(1);
  await expect(missing(dialog, 'EUR')).toContainText('Нет оценки USD');
  const { operation: pending } = await savedTransfer(page);
  expect(pending.valuations.received?.USD).toBeUndefined();
  expect(pending.valuations.amount).toEqual(original.valuations.amount);
  await preview(dialog);
  await consent(dialog, 'EUR', firstDate, '120', '2,75 USD');
  const { operation: final } = await savedTransfer(page);
  expect(final).toMatchObject({
    id: original.id,
    date: firstDate,
    account: original.account,
    to: original.to,
    order: original.order,
    usd: 300,
    rub: original.rub,
  });
  expect(final.valuations.amount).toEqual(original.valuations.amount);
  const prior = original.valuations.received.USD;
  expect(final.valuations.received.USD).toEqual({
    ...prior,
    value: 275,
    rates: { ...prior.rates, USD: '120' },
  });
});
