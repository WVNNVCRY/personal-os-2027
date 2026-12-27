import { decimalText } from '../components/decimal.js';
export function decimal(value) {
  const string = decimalText(value);
  if (!/^\d{1,14}(\.\d{1,12})?$/.test(string))
    throw Error('Курс должен быть положительным числом');
  const [whole, fraction = ''] = string.split('.');
  const number = BigInt(whole + fraction);
  if (number <= 0n) throw Error('Курс должен быть больше нуля');
  return { number, scale: 10n ** BigInt(fraction.length) };
}
export function divideDecimal(numerator, denominator = '1') {
  const a = decimal(numerator),
    b = decimal(denominator);
  const divisor = a.scale * b.number;
  const scaled = (a.number * b.scale * 100_000_000n + divisor / 2n) / divisor;
  if (scaled <= 0n || scaled > 99_999_999_999_999n * 100_000_000n)
    throw Error('Курс вне поддерживаемой точности');
  const whole = scaled / 100_000_000n;
  const fraction = String(scaled % 100_000_000n)
    .padStart(8, '0')
    .replace(/0+$/, '');
  return String(whole) + (fraction ? '.' + fraction : '');
}
