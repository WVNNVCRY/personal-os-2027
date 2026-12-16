import { test as base, expect } from '@playwright/test';
// CI and regular regression tests never depend on external providers.
// Rate-specific tests register their deterministic mock after these routes.
export const test = base.extend({
  context: async ({ context }, use) => {
    await context.route('https://open.er-api.com/**', (route) =>
      route.abort('internetdisconnected'),
    );
    await context.route('https://www.cbr-xml-daily.ru/**', (route) =>
      route.abort('internetdisconnected'),
    );
    await use(context);
  },
});
export { expect };
