import { database } from '../tests/fixtures/r02.js';
export async function choose(page, control, label) {
  if (!(await control.count())) {
    const groups = page
      .getByRole('dialog')
      .locator('details:not([open]) > summary');
    while (await groups.count()) await groups.first().click();
  }
  await reveal(page, control);
  if ((await control.getAttribute('aria-expanded')) !== 'true')
    await control.click();
  await page.getByRole('option', { name: label, exact: true }).click();
}

// Navigate through the same tabs and disclosures as a user; never unhide via DOM.
export async function financeSection(page, name) {
  const button = page
    .getByRole('navigation', { name: 'Разделы финансов' })
    .getByRole('button', { name, exact: true });
  await button.click();
}
export async function reveal(page, locator) {
  const section = await locator.evaluate((el) => {
    const parent = el.closest('section[hidden]');
    return parent?.getAttribute('aria-label');
  });
  const names = {
    Счета: 'Счета',
    'Журнал финансов': 'Журнал',
    'Долги и кредитки': 'Долги и кредитки',
    'Настройки финансов': 'Настройки финансов',
    'Обзор финансов': 'Обзор',
  };
  if (names[section]) await financeSection(page, names[section]);
  // Walk outermost first for nested disclosures.
  const summaries = locator.locator(
    'xpath=ancestor::details[not(@open)]/summary',
  );
  for (let i = 0, count = await summaries.count(); i < count; i++) {
    await summaries.first().click();
  }
}
export async function fill(page, locator, value) {
  await reveal(page, locator);
  await locator.fill(value);
}
export async function newAccount(page) {
  await financeSection(page, 'Счета');
  await page
    .getByRole('button', { name: 'Добавить счёт', exact: true })
    .click();
}
export async function newOperation(page) {
  await allJournal(page);
  await page
    .getByRole('button', { name: 'Добавить операцию', exact: true })
    .click();
  await page
    .getByRole('dialog')
    .getByText('Дополнительно', { exact: true })
    .click();
}

export async function allJournal(page) {
  await financeSection(page, 'Журнал');
  await choose(
    page,
    page.getByRole('combobox', { name: 'Период журнала' }),
    'Всё время',
  );
  const filters = page.locator(
    '#finance-journal details:not([open]) > summary',
  );
  if (await filters.count()) await filters.click();
}

export async function readFinanceSnapshot(page) {
  return page.evaluate(async (name) => {
    const request = indexedDB.open(name);
    const db = await new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      const read = db
        .transaction('state', 'readonly')
        .objectStore('state')
        .get('main');
      return await new Promise((resolve, reject) => {
        read.onsuccess = () => resolve(read.result.data);
        read.onerror = () => reject(read.error);
      });
    } finally {
      db.close();
    }
  }, database);
}
