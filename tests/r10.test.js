import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, globSync } from 'node:fs';

const read = (path) => readFileSync(path, 'utf8');
const dir = 'src/styles/tokens/';
const index = read(dir + 'index.css');
const files = [...index.matchAll(/@import ['"]\.\/([\w-]+\.css)['"]/g)].map(
  (m) => dir + m[1],
);
const variables = (s) =>
  [...s.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1]);
const primitives = new Map(
  [...read(dir + 'primitives.css').matchAll(/(--[\w-]+):\s*(#\w+)/g)].map(
    (m) => [m[1], m[2]],
  ),
);
const ui = globSync('src/**/*.css')
  .filter((p) => !p.startsWith(dir))
  .map(read)
  .join('\n');

test('R10: one registry and a single cascade entry', () => {
  assert.match(
    read('src/style.css'),
    /^@layer tokens, base, shell, components, modules;\s*@import .*tokens\/index.css.*layer\(tokens\)/,
  );
  assert.deepEqual(
    files.sort(),
    globSync(dir + '*.css')
      .filter((p) => !p.endsWith('index.css'))
      .sort(),
  );
  const colors = [...primitives.values()].map((v) => v.toUpperCase());
  assert.equal(new Set(colors).size, colors.length);
  const ds = read('DESIGN_SYSTEM.md');
  const registry = ds.slice(
    ds.indexOf('**Consolidated Neutral Scale'),
    ds.indexOf('**Nine Functional Groups'),
  );
  assert.deepEqual(colors.sort(), registry.match(/#[\dA-F]{6}/g).sort());
  assert.equal(primitives.get('--color-cobalt-500').toUpperCase(), '#6685FF');
  assert.doesNotMatch(ui, /#[a-f\d]{3,8}\b|\b(?:rgba?|hsla?)\(/i);
  for (const name of variables(ui)) assert.ok(!primitives.has(name), name);
});

function theme(mode) {
  const values = new Map();
  for (const path of files) {
    const seen = new Set();
    for (const [, selector, body] of read(path).matchAll(
      /([^{}]+)\{([^{}]*)\}/g,
    )) {
      if (selector.includes('data-theme') && !selector.includes(mode)) continue;
      for (const [, name, value] of body.matchAll(/(--[\w-]+):\s*([^;]+)/g)) {
        assert.ok(!seen.has(name), name);
        seen.add(name);
        if (values.has(name)) assert.match(selector, /data-theme/);
        if (!path.endsWith('primitives.css'))
          assert.doesNotMatch(value, /#|\brgba?\(/);
        values.set(name, value.trim());
      }
    }
  }
  return values;
}

function luminance(hex) {
  const channels = hex
    .slice(1)
    .match(/../g)
    .map((pair) => {
      const c = parseInt(pair, 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

for (const mode of ['light', 'dark']) {
  test('R10: ' + mode + ' token graph, series and contrast', () => {
    const values = theme(mode);
    assert.deepEqual(
      new Set(values.keys()),
      new Set(theme(mode === 'dark' ? 'light' : 'dark').keys()),
    );
    const resolved = new Map();
    function resolve(name, stack = []) {
      if (resolved.has(name)) return resolved.get(name);
      assert.ok(values.has(name), name);
      assert.ok(!stack.includes(name), stack.concat(name).join(' → '));
      const value = values.get(name).replace(/var\((--[\w-]+)\)/g, (_, ref) => {
        if (name.startsWith('--color-')) assert.match(ref, /^--color-/);
        return resolve(ref, [...stack, name]);
      });
      resolved.set(name, value);
      return value;
    }
    for (const name of values.keys()) resolve(name);
    const controls = read('src/components/controls.css');
    for (const [name, size] of [
      ['--legacy-control-height', '42px'],
      ['--legacy-control-radius', '9px'],
    ]) {
      assert.ok(!values.has(name));
      assert.ok(controls.includes(name + ': ' + size + ';'));
      values.set(name, size);
    }
    for (const name of variables(ui))
      if (name !== '--account-color') resolve(name);
    const color = (k) => resolve('--color-' + k);
    const series = Array.from({ length: 6 }, (_, i) =>
      color('chart-series-0' + (i + 1)),
    );
    assert.equal(new Set(series).size, 6);
    function contrast(a, b, min) {
      const x = luminance(color(a)) + 0.05;
      const y = luminance(color(b)) + 0.05;
      assert.ok(Math.max(x / y, y / x) >= min, a + ' / ' + b);
    }
    for (const surface of [
      'canvas',
      'surface',
      'subtle',
      'inset',
      'floating',
    ]) {
      for (const role of [
        'text-primary',
        'text-secondary',
        'text-tertiary',
        'accent-text',
        'focus-ring',
        'border-control',
      ]) {
        contrast(
          role,
          'background-' + surface,
          role === 'text-primary'
            ? 7
            : role === 'focus-ring' || role === 'border-control'
              ? 3
              : 4.5,
        );
      }
    }
    contrast('text-on-accent', 'accent-solid', 4.5);
    contrast('status-error-on-solid', 'status-error-solid', 4.5);
  });
}
