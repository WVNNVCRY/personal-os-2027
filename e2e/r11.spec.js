import { test, expect } from './fixtures';
import { newAccount } from './helpers';

for (const theme of ['dark', 'light']) {
  for (const section of ['Финансы', 'Привычки']) {
    test('R11 ' + section + ' ' + theme, async ({ page, context }) => {
      await page.addInitScript(() => {
        new MutationObserver((_, observer) => {
          if (document.querySelector('.app-shell')) {
            window.firstTheme = document.documentElement.dataset.theme;
            observer.disconnect();
          }
        }).observe(document, { subtree: true, childList: true });
      });
      await page.goto('./');
      const toggle = (p) => p.getByRole('button', { name: 'Переключить тему' });
      if (theme === 'light') await toggle(page).click();
      const root = page.locator('html');
      await expect(root).toHaveAttribute('data-theme', theme);
      await page.getByRole('button', { name: section, exact: true }).click();
      await expect(page.locator('.breadcrumbs b')).toContainText(section);
      await page.evaluate(async () => {
        await navigator.serviceWorker.ready;
      });
      await context.setOffline(true);
      await page.reload();
      await expect(page.locator('.app-shell')).toBeVisible();
      expect(await page.evaluate(() => window.firstTheme)).toBe(theme);
      expect(
        await root.evaluate((el) => getComputedStyle(el).colorScheme),
      ).toBe(theme);
      await context.setOffline(false);
      const other = await context.newPage();
      await other.goto('./');
      await expect(other.locator('html')).toHaveAttribute('data-theme', theme);
      if (section === 'Финансы') await newAccount(page);
      else
        await page
          .getByRole('button', { name: 'Добавить привычку', exact: true })
          .click();
      const input = page
        .getByRole('dialog')
        .getByLabel('Название', { exact: true });
      await input.fill('R11 draft');
      const draftState = () =>
        input.evaluate((el) => {
          const { x, y, width, height } = el
            .closest('[role="dialog"]')
            .getBoundingClientRect();
          return [
            el.selectionStart,
            el.selectionEnd,
            x,
            y,
            width,
            height,
            el.matches(':focus-visible'),
          ];
        });
      await input.press('ArrowLeft');
      const before = await draftState();
      await toggle(other).press('Enter');
      await expect(root).toHaveAttribute(
        'data-theme',
        theme === 'dark' ? 'light' : 'dark',
      );
      await expect(input).toHaveValue('R11 draft');
      await expect(input).toBeFocused();
      expect(await draftState()).toEqual(before);
    });
  }
}
