import test from 'node:test';
import assert from 'node:assert/strict';
import { applyTheme } from '../src/shell/theme.js';

for (const preference of ['dark', 'light', undefined, 'unknown']) {
  test('R11 confirmed theme ' + preference, () => {
    const document = {
      documentElement: { dataset: {} },
      querySelector: () => null,
    };
    applyTheme(document, preference);
    assert.equal(
      document.documentElement.dataset.theme,
      preference === 'light' ? 'light' : 'dark',
    );
  });
}
