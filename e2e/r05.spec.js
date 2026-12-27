import { test, expect } from './fixtures';
import {
  seedLegacy,
  appKey,
  database,
  backupV2,
} from '../tests/fixtures/r02.js';

import { inspect, isolateRates } from './r05-storage';

test.beforeEach(async ({ context }) => isolateRates(context));

function disconnect({ appKey, stage }) {
  const get = Storage.prototype.getItem;
  const set = Storage.prototype.setItem;
  const old = localStorage.getItem(appKey);
  let stopped = false;
  let written = false;
  let readBack = false;
  Storage.prototype.getItem = function (key) {
    if (stage === 'commit' && written && key === appKey) {
      if (readBack) stopped = true;
      readBack = true;
    }
    if (stopped && key === appKey) {
      window.interrupted = true;
      throw Error('offline');
    }
    return get.call(this, key);
  };
  Storage.prototype.setItem = function (key, value) {
    if (key !== appKey) return set.call(this, key, value);
    if (stage !== 'pending') set.call(this, key, value);
    if (stage === 'commit') {
      written = true;
      return;
    }
    if (stage === 'undo' && value !== old) {
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (...args) {
        if (this.name === 'state') {
          IDBObjectStore.prototype.put = put;
          const request = put.apply(this, args);
          this.transaction.abort();
          return request;
        }
        return put.apply(this, args);
      };
      return;
    }
    stopped = true;
    window.interrupted = true;
    throw Error('offline');
  };
}

for (const kind of ['reset', 'replace']) {
  for (const stage of ['pending', 'setItem', 'undo', 'commit']) {
    test(
      'A-08 ' + kind + ' / ' + stage + ' / second tab and two restarts',
      async ({ page, context }) => {
        await page.goto('./');
        await page
          .getByRole('button', { name: 'Настройки', exact: true })
          .click();
        const seed = backupV2();
        seed.app.active = 'settings';
        await page.locator('input[type=file]').setInputFiles({
          name: 'synthetic.json',
          mimeType: 'application/json',
          buffer: Buffer.from(JSON.stringify(seed)),
        });
        await expect(
          page.getByText('Данные восстановлены', { exact: true }),
        ).toBeVisible();
        const before = await inspect(page);
        await page.evaluate(disconnect, { appKey, stage });
        if (kind === 'reset') {
          await page
            .getByRole('button', { name: 'Очистить данные', exact: true })
            .click();
          await page
            .getByRole('button', { name: 'Да, очистить данные', exact: true })
            .click();
        } else {
          const copy = backupV2();
          copy.app.goals = [];
          copy.finance.operations[0].amount = 12345;
          copy.finance.operations[0].usd = 12345;
          await page.locator('input[type=file]').setInputFiles({
            name: 'second.json',
            mimeType: 'application/json',
            buffer: Buffer.from(JSON.stringify(copy)),
          });
        }
        await page.waitForFunction(() => window.interrupted);
        const other = await context.newPage();
        await other.goto('./');
        const ready = other.getByRole('button', {
          name: 'Настройки',
          exact: true,
        });
        await expect(ready).toBeVisible();
        const result = await inspect(other);
        if (stage === 'commit') {
          expect(result.rows[0][0].resetId).not.toBe(before.rows[0][0].resetId);
          expect(result.rows[0][0].pending).toBeNull();
          expect(JSON.parse(result.raw).resetId).toBe(
            result.rows[0][0].resetId,
          );
          expect(
            result.rows[1][0].data.operations.map((o) => o.amount),
          ).toEqual(kind === 'reset' ? [] : [12345]);
          expect(JSON.parse(result.raw).goals).toEqual([]);
        } else expect(result).toEqual(before);
        await other.reload();
        await expect(ready).toBeVisible();
        expect(await inspect(other)).toEqual(result);
      },
    );
  }
}

test('A-08 legacy migration survives repeated failure to compensate', async ({
  page,
}) => {
  await page.route('**/r05-seed', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<html></html>' }),
  );
  await page.goto('./r05-seed');
  const source = JSON.stringify(backupV2().app);
  await page.evaluate(
    ({ appKey, source }) => localStorage.setItem(appKey, source),
    { appKey, source },
  );
  await page.addInitScript(
    ({ appKey, source }) => {
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key === appKey && sessionStorage.getItem('allow') !== 'yes') {
          if (value !== source) set.call(this, key, value);
          throw Error('offline');
        }
        set.call(this, key, value);
      };
    },
    { appKey, source },
  );
  await page.goto('./');
  const stopped = page.getByRole('button', { name: 'Повторить запуск' });
  await expect(stopped).toBeVisible();
  const interrupted = await inspect(page);
  expect(interrupted.rows[0][0].pending.previous).toBe(source);
  expect(interrupted.rows[1]).toEqual([]);
  for (let attempt = 0; attempt < 2; attempt++) {
    await page.reload();
    await expect(stopped).toBeVisible();
    expect(await inspect(page)).toEqual(interrupted);
  }
  await page.evaluate(() => sessionStorage.setItem('allow', 'yes'));
  await page.reload();
  const ready = page.getByRole('button', { name: 'Настройки', exact: true });
  await expect(ready).toBeVisible();
  const result = await inspect(page);
  expect(JSON.parse(result.raw).goals).toEqual(backupV2().app.goals);
  expect(result.rows[0][0].pending).toBeNull();
  await page.reload();
  await expect(ready).toBeVisible();
  expect(await inspect(page)).toEqual(result);
});

for (const stage of ['pending', 'setItem', 'undo', 'commit']) {
  test(
    'A-08 v1 migration / ' + stage + ' / second tab and two restarts',
    async ({ page, context }) => {
      await context.route('**/r05-legacy', (route) =>
        route.fulfill({ contentType: 'text/html', body: '<html></html>' }),
      );
      await page.goto('./r05-legacy');
      const { app, finance } = backupV2();
      await page.evaluate(seedLegacy, {
        key: appKey,
        name: database,
        app,
        finance,
      });
      // Read evidence before startup through an independent same-origin
      // document. The interrupted application stays disconnected.
      const other = await context.newPage();
      await other.goto('./r05-legacy');
      await page.addInitScript(disconnect, { appKey, stage });
      await page.goto('./');
      await page.waitForFunction(() => window.interrupted);
      await expect(
        page.evaluate((key) => localStorage.getItem(key), appKey),
      ).rejects.toThrow('offline');
      const evidence = await inspect(other);
      if (stage === 'commit') {
        expect(evidence.rows[0][0].pending).toBeNull();
      } else {
        const pending = evidence.rows[0][0].pending;
        expect(pending.previous).toBe(JSON.stringify(app));
        if (stage === 'setItem') {
          expect(JSON.parse(evidence.raw).resetId).toBe(pending.resetId);
        } else expect(evidence.raw).toBe(pending.previous);
      }
      await other.goto('./');
      const ready = other.getByRole('button', {
        name: 'Настройки',
        exact: true,
      });
      await expect(ready).toBeVisible();
      const result = await inspect(other);
      if (stage === 'commit') expect(result).toEqual(evidence);
      expect(result.rows[0][0].pending).toBeNull();
      expect(result.rows[1][0].data.operations[0]).toMatchObject({
        ...finance.operations[0],
        rub: null,
      });
      expect(JSON.parse(result.raw).goals).toEqual(app.goals);
      await other.reload();
      await expect(ready).toBeVisible();
      expect(await inspect(other)).toEqual(result);
    },
  );
}

test('Checkpoint 03: persistent LocalStorage denial after compensated Reset preserves navigation and draft', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const button = (name) => page.getByRole('button', { name, exact: true });
  await page.goto('./');
  await button('Настройки').click();
  const seed = backupV2();
  seed.app.active = 'settings';
  await page
    .locator('input[type=file]')
    .setInputFiles({
      name: 'synthetic.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(seed)),
    });
  await expect(
    page.getByText('Данные восстановлены', { exact: true }),
  ).toBeVisible();
  const before = await inspect(page);
  await page.evaluate((key) => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (this === localStorage && k === key)
        throw new DOMException('Checkpoint 03 quota', 'QuotaExceededError');
      return original.call(this, k, v);
    };
  }, appKey);
  await button('Очистить данные').click();
  await button('Да, очистить данные').click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText(
    'Не удалось очистить данные',
  );
  await expect(page.getByText('Данные очищены', { exact: true })).toHaveCount(
    0,
  );
  await button('Отмена').click();
  await button('Финансы').click();
  await expect(
    page.getByRole('heading', { name: 'Финансы 2.0' }),
  ).toBeVisible();
  await expect(
    page.getByRole('status').filter({ hasText: 'Общее хранилище недоступно' }),
  ).toBeVisible();
  await button('Привычки').click();
  await button('Добавить привычку').click();
  const form = page.getByRole('dialog');
  const input = form.getByLabel('Название', { exact: true });
  await form.getByLabel('Повторений для дневной цели').fill('2');
  await input.fill('Checkpoint 03');
  await form.getByRole('button', { name: 'Создать привычку' }).click();
  await expect(form.getByRole('alert')).toContainText('Checkpoint 03 quota');
  await expect(input).toHaveValue('Checkpoint 03');
  expect(await inspect(page)).toEqual(before);
  expect(errors).toEqual([]);
});
