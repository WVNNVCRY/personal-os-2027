import { inspect } from './r05-storage';
import { test, expect } from './fixtures';
import { newAccount, fill } from './helpers';
import { appKey, database } from '../tests/fixtures/r02.js';

const button = (page, name) => page.getByRole('button', { name, exact: true });
const app = (page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)), appKey);
const mark = (page) => button(page, '+1 сегодня');
const theme = (page) => page.getByTitle('Переключить тему');
const lock = 'personal-os-2027:data';
async function create(page) {
  await page.goto('./');
  await button(page, 'Привычки').click();
  await button(page, 'Добавить привычку').click();
  await page
    .getByRole('dialog')
    .getByLabel('Название', { exact: true })
    .fill('R04');
  await page
    .getByRole('dialog')
    .getByLabel('Повторений для дневной цели')
    .fill('2');
  await button(page, 'Создать привычку').click();
  await expect(mark(page)).toBeVisible();
}
async function evidence(pages, testInfo) {
  const observations = await Promise.all(
    pages.map((page) =>
      page.evaluate(
        async ({ appKey, database }) => {
          const app = JSON.parse(localStorage.getItem(appKey));
          const db = await new Promise((resolve, reject) => {
            const req = indexedDB.open(database);
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
          });
          try {
            const tx = db.transaction(['meta', 'state', 'sport']);
            const rows = await Promise.all(
              ['meta', 'state', 'sport'].map(
                (name) =>
                  new Promise((resolve, reject) => {
                    const req = tx
                      .objectStore(name)
                      .get(name === 'meta' ? 'control' : 'main');
                    req.onsuccess = () => resolve(req.result);
                    req.onerror = () => reject(req.error);
                  }),
              ),
            );
            const stamp = ({ revision, lastOperationId }) => ({
              revision,
              lastOperationId,
            });
            return {
              resetId: rows[0].resetId,
              app: stamp(app),
              finance: stamp(rows[1]),
              sport: stamp(rows[2]),
              logs: app.habitTrackers[0]?.logs,
              theme: app.theme,
              locks: window.trace,
            };
          } finally {
            db.close();
          }
        },
        { appKey, database },
      ),
    ),
  );
  await testInfo.attach('R04', {
    body: JSON.stringify(observations, null, 2),
    contentType: 'application/json',
  });
  return observations;
}
test.beforeEach(async ({ context }, testInfo) => {
  if (!testInfo.title.includes('FX'))
    await context.addInitScript(() =>
      Object.defineProperty(navigator, 'onLine', {
        configurable: true,
        value: false,
      }),
    );
  await context.addInitScript(() => {
    if (!navigator.locks) return;
    const request = navigator.locks.request.bind(navigator.locks);
    window.trace = [];
    navigator.locks.request = (name, options, run) => {
      if (typeof options === 'function') return request(name, options);
      const mode = options?.mode ?? 'exclusive';
      window.trace.push(['request', name, mode]);
      return request(name, options, async (held) => {
        window.trace.push(['enter', name, mode]);
        try {
          const outcome = await run(held);
          if (outcome?.code === 'expired')
            window.trace.push(['expired', name, mode]);
          return outcome;
        } finally {
          window.trace.push(['exit', name, mode]);
        }
      });
    };
  });
});

test('A-03 competing habit actions, explicit reapply, missed storage event and focus', async ({
  page,
  context,
}, testInfo) => {
  await create(page);
  const other = await context.newPage();
  await other.addInitScript(() =>
    addEventListener('storage', (e) => e.stopImmediatePropagation(), true),
  );
  await other.goto('./');
  await expect(mark(other)).toBeVisible();
  const start = await app(page);
  await page.evaluate((name) => {
    window.entered = new Promise((resolve) => {
      navigator.locks.request(
        name,
        { mode: 'shared' },
        () =>
          new Promise((release) => {
            window.release = release;
            resolve();
          }),
      );
    });
    return window.entered;
  }, lock);
  try {
    await Promise.all([mark(page).click(), mark(other).click()]);
    await expect
      .poll(() =>
        page.evaluate(
          async () =>
            (await navigator.locks.query()).pending.filter(
              (x) => x.mode === 'exclusive',
            ).length,
        ),
      )
      .toBeGreaterThanOrEqual(2);
  } finally {
    await page.evaluate(() => window.release());
  }
  await expect
    .poll(async () => (await app(page)).revision)
    .toBe(start.revision + 1);
  const conflict = /изменилась в другой вкладке/;
  await expect
    .poll(
      async () =>
        (await page.getByText(conflict).count()) +
        (await other.getByText(conflict).count()),
    )
    .toBe(1);
  const loser = (await page.getByText(conflict).count()) ? page : other;
  await mark(loser).click();
  await expect
    .poll(async () => Object.values((await app(page)).habitTrackers[0].logs))
    .toEqual([2]);
  await page.evaluate(() => dispatchEvent(new Event('focus')));
  await expect(
    page.getByText('Дневная цель выполнена', { exact: true }),
  ).toBeVisible();
  await theme(page).click();
  await expect.poll(async () => (await app(page)).theme).not.toBe(start.theme);
  await other.evaluate(() => dispatchEvent(new Event('focus')));
  await expect(other.locator('html')).toHaveAttribute(
    'data-theme',
    (await app(page)).theme,
  );
  const [one, two] = await evidence([page, other], testInfo);
  expect(one.app).toEqual(two.app);
  expect(one.resetId).toBe(start.resetId);
  expect(one.app.revision).toBe(start.revision + 3);
  expect(
    one.locks.some(
      ([event, name, mode]) =>
        event === 'enter' && name === lock && mode === 'exclusive',
    ),
  ).toBeTruthy();
  await Promise.all([page.reload(), other.reload()]);
  for (const tab of [page, other]) {
    await expect(
      tab.getByText('Дневная цель выполнена', { exact: true }),
    ).toBeVisible();
    expect((await app(tab)).revision).toBe(one.app.revision);
  }
});
test('A-03 stale Finance form keeps input and requires another submit', async ({
  page,
  context,
}, testInfo) => {
  await page.goto('./');
  await button(page, 'Финансы').click();
  await newAccount(page);
  const form = page.getByRole('dialog');
  const name = form.getByLabel('Название', { exact: true });
  await fill(page, name, 'R04 draft');
  await fill(page, form.getByLabel('Начальный остаток'), '100');
  await fill(page, form.getByLabel('Дата остатка'), '2026-01-01');
  const other = await context.newPage();
  await other.goto('./');
  await expect(other.locator('.privacy-toggle')).toBeVisible();
  await other.locator('.privacy-toggle').click();
  await expect
    .poll(() => other.locator('.privacy-toggle').getAttribute('aria-pressed'))
    .toBe('true');
  await button(form, 'Создать').click();
  await expect(form.getByText(/изменилась в другой вкладке/)).toBeVisible();
  await expect(name).toHaveValue('R04 draft');
  await button(form, 'Создать').click();
  await expect(form).toHaveCount(0);
  await expect(
    page.getByRole('article', { name: 'Счёт R04 draft', exact: true }),
  ).toHaveCount(1);
  const [a, b] = await evidence([page, other], testInfo);
  expect(a.finance).toEqual(b.finance);
  expect(
    a.locks.some(([, name, mode]) => name === lock && mode === 'shared'),
  ).toBeTruthy();
});
test('A-04 no Web Locks denies initialization and writes', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'locks', { value: undefined }),
  );
  await page.goto('./');
  await expect(
    page.getByRole('alert').filter({ hasText: 'Web Locks' }),
  ).toBeVisible();
  expect(await app(page)).toBeNull();
});
test('A-05 quota failure and double submission keep draft and create one record', async ({
  page,
}, testInfo) => {
  await page.goto('./');
  await button(page, 'Привычки').click();
  await button(page, 'Добавить привычку').click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Повторений для дневной цели').fill('2');
  const input = form.getByLabel('Название', { exact: true });
  await input.fill('R04 retry');
  const initial = await app(page);
  await page.evaluate((key) => {
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === key) throw new DOMException('R04 quota', 'QuotaExceededError');
      return save.call(this, k, v);
    };
    window.restore = () => (Storage.prototype.setItem = save);
  }, appKey);
  await button(form, 'Создать привычку').click();
  await expect(form.getByRole('alert')).toHaveText('R04 quota');
  await expect(input).toHaveValue('R04 retry');
  expect(await app(page)).toEqual(initial);
  await page.evaluate(() => {
    window.restore();
    const form = document.querySelector('.habit-form');
    form.requestSubmit();
    form.requestSubmit();
  });
  await expect(form).toHaveCount(0);
  const [row] = await evidence([page], testInfo);
  expect(row.app.revision).toBe(initial.revision + 1);
  expect((await app(page)).habitTrackers).toHaveLength(1);
});

test('A-04 existing profile without locks supports stable navigation only', async ({
  page,
}) => {
  await create(page);
  const before = await app(page);
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'locks', { value: undefined }),
  );
  await page.reload();
  await expect(
    page.getByRole('status').filter({ hasText: 'Только чтение' }),
  ).toBeVisible();
  await mark(page).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Web Locks' }),
  ).toBeVisible();
  await theme(page).click();
  expect(await app(page)).toEqual(before);
});
test('A-04 shared read is released before the exclusive pending recheck', async ({
  page,
}, testInfo) => {
  await create(page);
  const before = await app(page);
  await page.evaluate(async (name) => {
    await new Promise((resolve, reject) => {
      const req = indexedDB.open(name);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction('meta', 'readwrite');
        const store = tx.objectStore('meta');
        const control = store.get('control');
        control.onsuccess = () =>
          store.put({
            ...control.result,
            pending: { operationId: 'test-only' },
          });
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onabort = () => reject(tx.error);
      };
    });
    window.trace = [];
    dispatchEvent(new Event('focus'));
  }, database);
  await expect
    .poll(() =>
      page.evaluate((name) => {
        const events = window.trace.filter(([, key]) => key === name);
        return events.some(
          ([event, , mode], i) =>
            event === 'request' &&
            mode === 'exclusive' &&
            events
              .slice(0, i)
              .some(
                ([previous, , held]) =>
                  previous === 'exit' && held === 'shared',
              ),
        );
      }, lock),
    )
    .toBe(true);
  await mark(page).click();
  expect(await app(page)).toEqual(before);
  await evidence([page], testInfo);
});

test('A-05 Finance abort preserves draft and post-commit response loss creates one account', async ({
  page,
}, testInfo) => {
  await page.goto('./');
  await button(page, 'Финансы').click();
  await newAccount(page);
  const form = page.getByRole('dialog');
  const name = form.getByLabel('Название', { exact: true });
  await fill(page, name, 'R04 abort');
  await fill(page, form.getByLabel('Начальный остаток'), '35');
  await fill(page, form.getByLabel('Дата остатка'), '2026-01-01');
  const [initial] = await evidence([page], testInfo);
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'state') {
        this.transaction.abort();
        throw Error('R04 abort');
      }
      return put.apply(this, args);
    };
    window.restorePut = () => (IDBObjectStore.prototype.put = put);
  });
  await button(form, 'Создать').click();
  await expect(form.getByRole('alert')).toBeVisible();
  await expect(name).toHaveValue('R04 abort');
  const [failure] = await evidence([page], testInfo);
  expect(failure.finance).toEqual(initial.finance);
  await page.evaluate(() => {
    window.restorePut();
    const request = navigator.locks.request.bind(navigator.locks);
    navigator.locks.request = async (...args) => {
      const result = await request(...args);
      if (result?.status === 'committed') {
        navigator.locks.request = request;
        throw Error('R04 lost reply');
      }
      return result;
    };
  });
  await button(form, 'Создать').click();
  await expect(form).toHaveCount(0);
  await expect(
    page.getByRole('article', { name: 'Счёт R04 abort', exact: true }),
  ).toHaveCount(1);
  const [saved] = await evidence([page], testInfo);
  expect(saved.finance.revision).toBe(initial.finance.revision + 1);
});

for (const method of ['getItem', 'setItem'])
  test(
    'A-05 a persistent ' +
      method +
      ' denial still allows navigation on the validated snapshot',
    async ({ page }, testInfo) => {
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await create(page);
      const baseline = await app(page);
      await page.evaluate(
        ({ key, method }) => {
          const original = Storage.prototype[method];
          window.reenable = () => (Storage.prototype[method] = original);
          Storage.prototype[method] = function (k, ...args) {
            if (k === key && this === localStorage)
              throw new DOMException('R04 storage denied', 'SecurityError');
            return original.call(this, k, ...args);
          };
        },
        { key: appKey, method },
      );
      try {
        for (const section of [
          'Финансы',
          'Настройки',
          'Привычки',
          'Финансы',
          'Привычки',
        ]) {
          await button(page, section).click();
          await expect(page.locator('.breadcrumbs b')).toHaveText(section);

          await expect(
            page.locator('main .content > *:visible').first(),
          ).toBeVisible();

          await expect(
            page
              .getByRole('status')
              .filter({ hasText: 'Общее хранилище недоступно' }),
          ).toBeVisible();
        }
        await mark(page).click();
        await expect(
          page.getByRole('alert').filter({ hasText: 'R04 storage denied' }),
        ).toBeVisible();
        await expect(mark(page)).toBeVisible();
      } finally {
        await page.evaluate(() => window.reenable());
      }
      expect(await app(page)).toEqual(baseline);
      await mark(page).click();
      await expect
        .poll(async () =>
          Object.values((await app(page)).habitTrackers[0].logs),
        )
        .toEqual([1]);
      const [latest] = await evidence([page], testInfo);
      expect(latest.app.revision).toBe(baseline.revision + 1);
      expect(errors).toEqual([]);
    },
  );
test('A-03 a failed FX response released after a confirmed Reset leaves the new state pristine', async ({
  page,
  context,
}, testInfo) => {
  const started = Promise.withResolvers(),
    reply = Promise.withResolvers();
  const failed = Promise.withResolvers();
  await context.route('https://open.er-api.com/**', async (route) => {
    started.resolve();
    await reply.promise;
    await route.abort('failed');
  });
  await context.route('https://www.cbr-xml-daily.ru/**', async (route) => {
    await route.abort('failed');
    failed.resolve();
  });
  await page.goto('./');
  await started.promise;
  await button(page, 'Настройки').click();
  await button(page, 'Очистить данные').click();
  await button(page, 'Да, очистить данные').click();
  await expect(page.getByText('Данные очищены', { exact: true })).toBeVisible();
  const [after] = await evidence([page], testInfo);
  expect(after.finance.revision).toBe(0);
  reply.resolve();
  await failed.promise;
  await expect
    .poll(() =>
      page.evaluate(() => window.trace.some(([event]) => event === 'expired')),
    )
    .toBe(true);
  const [late] = await evidence([page], testInfo);
  expect(late.finance).toEqual(after.finance);
  expect(late.resetId).toBe(after.resetId);
});

test('A-03 Reset overtakes the very first scheduled FX claim before its lock is granted', async ({
  page,
  context,
}, testInfo) => {
  // Suppress startup refresh until the synthetic online event below.
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      value: false,
    }),
  );
  let attempts = 0;
  await context.route('https://open.er-api.com/**', (route) => {
    attempts++;
    return route.abort();
  });
  await context.route('https://www.cbr-xml-daily.ru/**', (route) => {
    attempts++;
    return route.abort();
  });
  await page.goto('./');
  await button(page, 'Настройки').click();
  await button(page, 'Очистить данные').click();
  await expect(button(page, 'Да, очистить данные')).toBeVisible();
  const [start] = await evidence([page], testInfo);
  await page.evaluate((name) => {
    const request = navigator.locks.request.bind(navigator.locks);
    const barrier = Promise.withResolvers();
    window.resumeClaim = () => barrier.resolve();
    window.attempt = null;
    navigator.locks.request = async (key, options, run) => {
      if (key !== name || options.mode !== 'shared')
        return request(key, options, run);
      navigator.locks.request = request;
      window.attempt = 'waiting';
      await barrier.promise;
      const outcome = await request(key, options, run);
      window.attempt = outcome?.code ?? outcome?.status ?? 'read';
      return outcome;
    };
    Object.defineProperty(navigator, 'onLine', { value: true });
    window.dispatchEvent(new Event('online'));
  }, lock);
  let committed;
  try {
    await expect
      .poll(() => page.evaluate(() => window.attempt))
      .toBe('waiting');
    await button(page, 'Да, очистить данные').click();
    await expect(
      page.getByText('Данные очищены', { exact: true }),
    ).toBeVisible();
    committed = await inspect(page);
  } finally {
    await page.evaluate(() => window.resumeClaim());
  }
  await expect.poll(() => page.evaluate(() => window.attempt)).toBe('expired');
  const [after] = await evidence([page], testInfo);
  expect(after.resetId).not.toBe(start.resetId);
  // R05 stamps all three areas with the Reset operation before the claim resumes.
  const [[control], [finance]] = committed.rows;
  expect(control.pending).toBeNull();
  expect(control.resetId).toBe(after.resetId);
  expect(control.lastOperationId).toMatch(/^[0-9a-f-]{36}$/i);
  expect(control.lastOperationId).not.toBe(start.finance.lastOperationId);
  for (const area of [after.app, after.finance, after.sport])
    expect(area).toEqual({
      revision: 0,
      lastOperationId: control.lastOperationId,
    });
  expect(finance.data.fx).toBeUndefined();
  expect(await inspect(page)).toEqual(committed);
  expect(attempts).toBe(0);
});
