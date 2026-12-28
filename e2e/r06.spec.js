import { build } from 'vite';
import { test, expect } from './fixtures';

// Serve a synthetic R01 client on the same origin in both preview and dev.
// No test routes or database handles enter the shipping bundle.
let body;
test.beforeAll(async () => {
  const [bundle] = await build({
    configFile: false,
    logLevel: 'error',
    build: {
      write: false,
      lib: {
        entry: 'tests/fixtures/r06.js',
        formats: ['iife'],
        name: 'client',
      },
    },
  });
  const script = bundle.output.find(
    (file) => file.type === 'chunk' && file.isEntry,
  );
  // Expose the IIFE explicitly even when the init script runs in a wrapper.
  body = script.code + '\nglobalThis.client = client;';
});
for (const type of ['mark', 'payment', 'restart']) {
  for (const stage of ['before', 'after', 'later']) {
    test(
      'A-06 reload ' + stage + ' ' + type + ' with lost reply',
      async ({ page }, testInfo) => {
        // Install the client on both navigations without transporting a second
        // synthetic resource through route.fulfill.
        await page.addInitScript({ content: body });
        await page.route('**/draft-test.html', (route) =>
          route.fulfill({
            contentType: 'text/html',
            body: '<!doctype html><title>R06</title>',
          }),
        );
        await page.goto('./draft-test.html');
        expect(
          await page.evaluate(() => typeof globalThis.client?.prepare),
        ).toBe('function');
        const before = await page.evaluate(
          async ({ type, stage }) => {
            const input = await client.prepare(type);
            const api = client.form(type, async (send) => {
              if (stage !== 'before') {
                const result = await send();
                if (result.status !== 'committed')
                  throw Error('Fixture command failed');
              }
              // The sender still owns exclusive here. A protocol read would deadlock.
              window.receipt = await client.receipt();
              return new Promise(() => {});
            });
            const { draft } = await api.save(input);
            window.pendingReply = api.submit(draft);
            return draft;
          },
          { type, stage },
        );
        await page.waitForFunction(() => window.receipt?.operationId);
        const operationId = await page.evaluate(
          () => window.receipt.operationId,
        );
        await page.reload();
        const after = await page.evaluate(
          async ({ type, id, stage }) => {
            await client.openProfile();
            if (stage === 'later') await client.advanceRow(type);
            const api = client.form(type);
            const restored = await api.restore(id);
            const reply =
              stage === 'after' ? restored : await api.submit(restored.draft);
            const snapshot = await client.facts(type);
            return { status: restored.status, reply: reply.status, snapshot };
          },
          { type, id: before.id, stage },
        );
        await testInfo.attach('A-06', {
          contentType: 'application/json',
          body: JSON.stringify({ operationId, base: before.base, ...after }),
        });
        expect(after.status).toBe(
          { before: 'retryable', after: 'committed', later: 'conflict' }[stage],
        );
        expect(after.reply).toBe(stage === 'later' ? 'conflict' : 'committed');
        expect(after.snapshot.operationId).toBe(
          stage === 'later' ? 'later' : operationId,
        );
        expect(after.snapshot.count).toBe(1);
      },
    );
  }
}
