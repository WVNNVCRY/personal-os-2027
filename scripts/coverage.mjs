import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readdirSync } from 'node:fs';
const result = spawnSync(
  process.execPath,
  [
    '--test',
    '--experimental-test-coverage',
    '--test-coverage-include=src/finance/core.js',
    '--test-coverage-include=src/finance/accounts.js',
    '--test-coverage-include=src/finance/categories.js',
    '--test-coverage-include=src/finance/operations.js',
    '--test-coverage-include=src/finance/journal.js',
    '--test-coverage-include=src/finance/debts.js',
    '--test-coverage-include=src/finance/store.js',
    '--test-coverage-include=src/storage/reset.js',
    '--test-coverage-include=src/storage/protocol.js',
    '--test-coverage-include=src/storage/drafts.js',
    '--test-coverage-include=src/habits/core.js',
    '--test-coverage-include=src/sport/core.js',
    '--test-coverage-include=src/sport/store.js',
    '--test-coverage-include=src/finance/confirmation.js',
    '--test-coverage-include=src/finance/valuation.js',
    '--test-coverage-include=src/finance/divide.js',
    '--test-coverage-include=src/finance/rates.js',
    '--test-coverage-include=src/finance/rates-service.js',
    '--test-coverage-lines=85',
    '--test-coverage-branches=75',
    '--test-coverage-functions=90',
    ...readdirSync('tests')
      .filter((name) => name.endsWith('.test.js'))
      .map((name) => `tests/${name}`),
  ],
  { encoding: 'utf8' },
);
mkdirSync('coverage', { recursive: true });
writeFileSync(
  'coverage/report.txt',
  (result.stdout || '') + (result.stderr || ''),
);
process.stdout.write(result.stdout || '');
process.stderr.write(result.stderr || '');
if (result.error) console.error(result.error.message);
process.exit(result.status ?? 1);
