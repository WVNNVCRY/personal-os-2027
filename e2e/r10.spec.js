import { test, expect } from './fixtures';

for (const theme of ['dark', 'light']) {
  test(`R10: ${theme} module order and portal styles`, async ({ page }) => {
    await page.goto('./');
    if (theme === 'light')
      await page.getByRole('button', { name: 'Переключить тему' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    const snapshot = () =>
      page.evaluate(() => {
        const read = (parent, tag, cls) => {
          const el = document.createElement(tag);
          el.className = cls;
          parent.append(el);
          const style = getComputedStyle(el);
          const result = [
            style.color,
            style.backgroundColor,
            style.borderColor,
            style.fontFamily,
            style.height,
            style.boxShadow,
          ];
          el.remove();
          return result;
        };
        const root = document.querySelector('.content');
        const field = read(root, 'input', 'ui-input');
        const menu = read(document.body, 'div', 'ui-select-menu');
        return {
          field,
          menu,
          brand: getComputedStyle(document.documentElement)
            .getPropertyValue('--color-accent-brand')
            .trim(),
        };
      });
    let baseline;
    for (const name of ['Финансы', 'Привычки', 'Финансы', 'Спорт', 'Обзор']) {
      await page.getByRole('button', { name, exact: true }).click();
      await expect(
        page.locator(
          '.content.' +
            {
              Финансы: 'finance',
              Привычки: 'habits',
              Спорт: 'sport',
              Обзор: 'overview',
            }[name] +
            '-page',
        ),
      ).toBeVisible();
      const result = await snapshot();
      expect(result.brand.toUpperCase()).toBe('#6685FF');
      expect(result.menu[1]).toBe(
        theme === 'dark' ? 'rgb(41, 45, 53)' : 'rgb(255, 255, 255)',
      );
      expect(result.menu[5]).not.toBe('none');
      baseline ??= result;
      expect(result).toEqual(baseline);
    }
  });
}
