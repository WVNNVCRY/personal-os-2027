import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decimalText, decimalError } from '../src/components/decimal.js';
import { empty, minor, percentage, balances } from '../src/finance/core.js';
import { saveDebt, minimum } from '../src/finance/debts.js';
import { divideDecimal } from '../src/finance/rates.js';
import { monthFilters } from '../src/finance/journal.js';

test('decimal input accepts comma, dot and copied thousands without changing exact minor units', () => {
  for (const text of ['25,6', '25.6', ' 25,6 ']) {
    assert.equal(minor(text), 2560);
    assert.equal(percentage(10000, text), 2560);
    assert.equal(decimalError(text, 'percent'), '');
  }
  for (const space of [' ', '\u00a0', '\u202f']) {
    assert.equal(minor(`1${space}234,56`), 123456);
    assert.equal(divideDecimal(`1${space}234,5678`), '1234.5678');
  }
  assert.equal(minor('-1 234,56'), -123456);
  assert.equal(percentage(100000000, '0,0001'), 100);
  for (const invalid of [
    '25,6.1',
    '25,,6',
    '2 5,6',
    '1e2',
    'NaN',
    'Infinity',
    '25,',
  ]) {
    assert.throws(() => minor(invalid));
    assert.throws(() => percentage(10000, invalid));
    assert.ok(decimalError(invalid, 'percent'));
  }
  assert.ok(decimalError('1,001', 'money'));
  assert.ok(decimalError('1,00001', 'percent'));
  assert.ok(decimalError('-1', 'percent', { min: 0 }));
  assert.ok(decimalError('100,1', 'percent', { max: 100 }));
  assert.equal(decimalError('100,0000', 'percent', { min: 0, max: 100 }), '');
  assert.equal(decimalText(' 12,5 '), '12.5');
  assert.ok(decimalError('9'.repeat(400), 'percent'));
  assert.ok(decimalError('90071992547409,92', 'money'));
  assert.equal(decimalError('90071992547409,91', 'money'), '');
});
test('debt comma percentages are canonical and cannot bypass minimum payment limits', () => {
  const fields = {
    name: 'Кредитка',
    type: 'card',
    currency: 'RUB',
    date: '2026-01-01',
    balance: '1 000',
    rate: '25,6',
    ratePeriod: 'year',
    minimumMode: 'percent',
    minimum: '5,5',
    paymentDay: '1',
    limit: '2 000',
  };
  const state = saveDebt(empty(), fields),
    d = state.debts[0];
  assert.equal(d.rate, '25.6');
  assert.equal(d.minimum, '5.5');
  assert.equal(minimum(d, balances(state).debts[d.id]), 5500);
  assert.equal(balances(state).expense, 0);
  for (const minimumValue of ['100,1', '-0,1', 'no', '5,'])
    assert.throws(() =>
      saveDebt(empty(), { ...fields, minimum: minimumValue }),
    );
});
test('journal month boundaries follow local calendar including leap years and year rollover', () => {
  assert.deepEqual(
    [
      monthFilters(new Date(2028, 1, 15)).from,
      monthFilters(new Date(2028, 1, 15)).to,
    ],
    ['2028-02-01', '2028-02-29'],
  );
  assert.equal(monthFilters(new Date(2027, 0, 1), -1).from, '2026-12-01');
  assert.equal(monthFilters(new Date(2027, 0, 1), -1).to, '2026-12-31');
});
