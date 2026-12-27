import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseAst } from 'vite';

const files = readdirSync('src', { recursive: true }).filter((file) =>
  /\.jsx?$/.test(file),
);
const graph = new Map();

for (const file of files) {
  const source = readFileSync(join('src', file), 'utf8');
  const imports = parseAst(source, { lang: 'jsx' }).body.flatMap((node) => {
    if (!node.source) return [];
    const path = node.source.value;
    if (!path.startsWith('.')) return [path];
    const target = join(dirname(file), path);
    return [
      files.find((name) =>
        [target, target + '.js', target + '.jsx'].includes(name),
      ) ?? target,
    ];
  });
  graph.set(file, { source, imports });
}

test('R01 A-01 — module imports use public entries outside main', () => {
  const owners = ['finance', 'habits', 'sport', 'storage'];
  for (const [file, { imports, source }] of graph) {
    if (file === 'main.jsx') continue;
    const owner = file.split('/')[0];
    for (const target of imports) {
      const other = target.split('/')[0];
      if (!owners.includes(other) || other === owner) continue;
      assert.notEqual(owner, 'components', file);
      if (other === 'storage') {
        assert.ok(
          target === 'storage/contracts.js' ||
            (file.endsWith('/store.js') && target === 'storage/database.js'),
          file + ' → ' + target,
        );
      } else {
        assert.ok(
          target === other + '/api.js' ||
            (owner === 'storage' && target === other + '/data.js'),
          file + ' → ' + target,
        );
      }
    }
    if (owner === 'components')
      assert.doesNotMatch(
        source,
        /\b(localStorage|sessionStorage|indexedDB|dexie)\b/,
        file,
      );
  }
});

test('R01 A-01 — isolated domain and contract dependencies', () => {
  const visited = new Set();
  function visit(file) {
    if (visited.has(file)) return;
    visited.add(file);
    const { source, imports } = graph.get(file);
    assert.doesNotMatch(
      source,
      /\b(window|document|localStorage|sessionStorage|indexedDB|fetch|navigator)\b/,
      file,
    );
    for (const target of imports) {
      assert.ok(
        graph.has(target) &&
          target.endsWith('.js') &&
          !target.endsWith('/store.js') &&
          (!target.startsWith('storage/') || target === 'storage/contracts.js'),
        file + ' → ' + target,
      );
      visit(target);
    }
  }
  for (const file of [
    'finance/api.js',
    'habits/api.js',
    'sport/core.js',
    'finance/accounts.js',
    'finance/operations.js',
    'finance/debts.js',
    'finance/journal.js',
  ])
    visit(file);
});
