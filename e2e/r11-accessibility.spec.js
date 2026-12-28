import { test, expect } from './fixtures';
import { financeSection, fill } from './helpers';
import { appKey } from '../tests/fixtures/r02.js';

const button = (page, name) => page.getByRole('button', { name, exact: true });
const toggle = (page) => button(page, 'Переключить тему');
const other = (theme) => (theme === 'dark' ? 'light' : 'dark');

// WCAG relative luminance from composited sRGB pixels.
function luminance(rgb) {
  const linear = rgb.map((byte) => {
    const c = byte / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

async function measure(locator, property, outside = false) {
  const pair = await locator.evaluate(
    (element, { property, outside }) => {
      const style = getComputedStyle(element);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      const ctx = canvas.getContext('2d');
      const pixel = () => [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
      const paint = (color) => {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
      };
      const layers = [];
      for (let node = element; node; node = node.parentElement) {
        const css = getComputedStyle(node);
        if (
          css.opacity !== '1' ||
          css.filter !== 'none' ||
          css.mixBlendMode !== 'normal'
        )
          throw Error('Unsupported compositing: ' + node.tagName);
        if (outside && node === element) continue;
        if (css.backgroundImage !== 'none')
          throw Error(
            'Background image requires pixel review: ' + node.className,
          );
        layers.unshift(css.backgroundColor);
        if (/^rgb\(/.test(css.backgroundColor)) break;
      }
      for (const layer of layers) paint(layer);
      if (ctx.getImageData(0, 0, 1, 1).data[3] !== 255)
        throw Error('Unresolved backdrop');
      const background = pixel();
      paint(style[property]);
      return {
        foreground: pixel(),
        background,
        layers,
        color: style[property],
        width: style.borderTopWidth,
        border: style.borderTopStyle,
        outline: style.outlineStyle,
        outlineWidth: style.outlineWidth,
        offset: style.outlineOffset,
        shadow: style.boxShadow,
        focusVisible: element.matches(':focus-visible'),
        font: style.font,
        scheme: style.colorScheme,
      };
    },
    { property, outside },
  );
  const [low, high] = [pair.foreground, pair.background]
    .map(luminance)
    .sort((a, b) => a - b);
  return { ...pair, ratio: (high + 0.05) / (low + 0.05) };
}

async function record(info, name, data) {
  await info.attach(name, {
    contentType: 'application/json',
    body: JSON.stringify(data, null, 2),
  });
}

async function open(page, theme, section) {
  await page.goto('./');
  if (theme === 'light') await toggle(page).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  await button(page, section).click();
  await expect(
    page.getByRole('heading', { level: 1, name: new RegExp(section) }),
  ).toBeVisible();
}

async function form(page, section) {
  const finance = section === 'Финансы';
  if (finance) await financeSection(page, 'Счета');
  const launch = button(page, finance ? 'Добавить счёт' : 'Добавить привычку');
  await launch.press('Enter');
  const dialog = page.getByRole('dialog', {
    name: finance ? 'Новый счёт' : 'Новая привычка',
    exact: true,
  });
  await expect(dialog).toHaveAttribute('aria-modal', 'true');
  const field = dialog.getByRole('textbox', { name: 'Название', exact: true });
  await expect(field).toBeFocused();
  return { launch, dialog, field };
}

for (const theme of ['dark', 'light']) {
  test('R11 A11y shell ' + theme, async ({ page }, info) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./');
    const skip = page.getByRole('link', { name: 'К содержимому' });
    const main = page.getByRole('main');
    await expect(toggle(page)).toBeVisible();
    if (theme === 'light') await toggle(page).press('Enter');
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await page.reload();
    await expect(main).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    const skipFocus = await measure(skip, 'outlineColor', true);
    await record(info, 'skip focus', skipFocus);
    expect.soft(skipFocus.ratio).toBeGreaterThanOrEqual(3);
    expect.soft(skipFocus.focusVisible).toBe(true);
    expect.soft(skipFocus.outline).toBe('solid');
    await page.keyboard.press('Enter');
    await expect(main).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(toggle(page)).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(toggle(page)).toBeFocused();
    for (const key of ['Enter', 'Space']) {
      const read = () =>
        page.evaluate((k) => JSON.parse(localStorage.getItem(k)), appKey);
      const before = await read();
      await page.keyboard.press(key);
      await expect(page.locator('html')).toHaveAttribute(
        'data-theme',
        other(before.theme),
      );
      await expect(toggle(page)).toBeFocused();
      expect(await read()).toMatchObject({
        revision: before.revision + 1,
        resetId: before.resetId,
        theme: other(before.theme),
      });
      const ring = await measure(toggle(page), 'outlineColor', true);
      await record(info, key, ring);
      expect.soft(ring.ratio).toBeGreaterThanOrEqual(3);
      expect.soft(ring.focusVisible).toBe(true);
      expect.soft(ring.outline).toBe('solid');
      expect.soft(parseFloat(ring.outlineWidth)).toBeGreaterThanOrEqual(2);
      expect.soft(parseFloat(ring.offset)).toBeGreaterThanOrEqual(2);
    }
    await button(page, 'Настройки').press('Enter');
    await expect(button(page, 'Светлая тема')).toHaveAttribute(
      'aria-pressed',
      String(theme === 'light'),
    );
    await expect(button(page, 'Тёмная тема')).toHaveAttribute(
      'aria-pressed',
      String(theme === 'dark'),
    );
  });

  for (const section of ['Финансы', 'Привычки']) {
    test('R11 A11y D-01 ' + section + ' ' + theme, async ({ page }, info) => {
      await open(page, theme, section);
      const title = page.getByRole('heading', { level: 1 });
      const { launch, field } = await form(page, section);
      await field.evaluate(async (el) =>
        Promise.all(el.getAnimations().map((a) => a.finished)),
      );
      const border = await measure(field, 'borderTopColor');
      const focus = await measure(field, 'borderTopColor', true);
      await page.keyboard.press('Tab');
      await field.evaluate(async (el) =>
        Promise.all(el.getAnimations().map((a) => a.finished)),
      );
      const idle = await measure(field, 'borderTopColor', true);
      const inner = await measure(field, 'borderTopColor');
      await page.keyboard.press('Escape');
      await expect(launch).toBeFocused();
      const pairs = [
        ['heading', await measure(title, 'color'), 7],
        [
          'accent',
          await measure(page.locator('.nav-item.active'), 'color'),
          4.5,
        ],
        [
          'secondary',
          await measure(page.locator('.page-heading p').first(), 'color'),
          4.5,
        ],
        ['primary', await measure(launch, 'color'), 4.5],
        ['control inside', inner, 3],
        ['control outside', idle, 3],
        ['focus inside', border, 3],
        ['focus outside', focus, 3],
        ['button focus', await measure(launch, 'outlineColor', true), 3],
      ];
      await record(info, 'D-01', pairs);
      for (const [name, pair, min] of pairs) {
        expect.soft(pair.scheme, name).toBe(theme);
        expect.soft(pair.ratio, name).toBeGreaterThanOrEqual(min);
        if (name.includes('focus'))
          expect.soft(pair.focusVisible, name).toBe(true);
        if (name === 'button focus') {
          expect.soft(pair.outline).toBe('solid');
          expect.soft(parseFloat(pair.outlineWidth)).toBeGreaterThanOrEqual(2);
          expect.soft(parseFloat(pair.offset)).toBeGreaterThanOrEqual(2);
        }
      }
      expect(inner.border).not.toBe('none');
      expect(parseFloat(inner.width)).toBeGreaterThan(0);
      expect(focus.color).not.toBe(idle.color);
    });
    test('R11 A11y dialog ' + section + ' ' + theme, async ({ page }, info) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await open(page, theme, section);
      const { dialog, field, launch } = await form(page, section);
      const motion = await dialog.evaluate((el) =>
        [el, ...el.querySelectorAll('*')]
          .filter((n) => n.getClientRects().length)
          .flatMap((n) => {
            const css = getComputedStyle(n);
            const spatial = css.transitionProperty
              .split(',')
              .some((key) =>
                /^(all|transform|scale|translate|rotate|width|height|top|left|right|bottom|inset|margin.*|padding.*)$/.test(
                  key.trim(),
                ),
              );
            if (
              css.animationName === 'none' &&
              (!spatial ||
                css.transitionDuration
                  .split(',')
                  .every((t) => parseFloat(t) === 0))
            )
              return [];
            return [
              [
                n.className,
                css.animationName,
                css.transitionProperty,
                css.transitionDuration,
              ],
            ];
          }),
      );
      await record(info, 'reduced-motion', motion);
      expect.soft(motion).toEqual([]);
      const close = button(dialog, 'Закрыть окно');
      for (
        let i = 0;
        i < 32 && !(await close.evaluate((n) => n === document.activeElement));
        i++
      ) {
        await page.keyboard.press('Shift+Tab');
        await expect(dialog.locator(':focus')).toHaveCount(1);
      }
      await expect(close).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      const last = await dialog.evaluate(
        (el) =>
          document.activeElement !== el &&
          el.contains(document.activeElement) &&
          document.activeElement.getAttribute('aria-label') !== 'Закрыть окно',
      );
      expect(last).toBe(true);
      await page.keyboard.press('Tab');
      await expect(close).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(dialog.locator(':focus')).toHaveCount(1);
      await expect(field).toHaveAttribute('required', '');
      await button(
        dialog,
        section === 'Финансы' ? 'Создать' : 'Создать привычку',
      ).press('Enter');
      await expect(
        dialog.getByRole('alert').filter({ hasText: 'Заполните это поле.' }),
      ).toBeVisible();
      await expect(field).toHaveAttribute('aria-invalid', 'true');
      await expect(field).toHaveAccessibleDescription('Заполните это поле.');
      await expect(field).toBeFocused();
      expect(
        await field.evaluate(
          (el) => el.validity.valueMissing && !!el.validationMessage,
        ),
      ).toBe(true);
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(launch).toBeFocused();
    });
  }
}

test('R11 A11y Finance stale draft alert', async ({ page, context }) => {
  await open(page, 'dark', 'Финансы');
  const { dialog, field } = await form(page, 'Финансы');
  await field.fill('R11 draft');
  await fill(page, dialog.getByLabel('Начальный остаток'), '100');
  await fill(page, dialog.getByLabel('Дата остатка'), '2026-01-01');
  const otherPage = await context.newPage();
  await otherPage.goto('./');
  const privacy = otherPage.locator('.privacy-toggle');
  await privacy.press('Enter');
  await expect(privacy).toHaveAttribute('aria-pressed', 'true');
  await button(dialog, 'Создать').press('Enter');
  await expect(
    dialog
      .getByRole('alert')
      .filter({ hasText: /изменилась в другой вкладке/ }),
  ).toBeVisible();
  await expect(field).toHaveValue('R11 draft');
});
