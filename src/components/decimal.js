// Accept Russian and international decimal notation without floating-point parsing.
export function decimalText(value) {
  const text = String(value).trim();
  // Spaces are allowed only as complete thousands groups, including NBSP.
  const grouped = /^-?\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?:[.,]\d+)?$/;
  return (
    grouped.test(text) ? text.replace(/[ \u00a0\u202f]/g, '') : text
  ).replace(',', '.');
}
export function decimalError(value, kind = 'money', { min, max } = {}) {
  const text = decimalText(value);
  const precision = kind === 'percent' ? 4 : kind === 'rate' ? 12 : 2;
  if (!new RegExp(`^-?\\d+(?:\\.\\d{1,${precision}})?$`).test(text))
    return `Введите число: например, 25,6. Не больше ${precision} знаков после запятой.`;
  if (!Number.isFinite(Number(text))) return 'Слишком большое число.';
  if (kind === 'money') {
    const [whole, fraction = ''] = text.replace('-', '').split('.');
    if (
      BigInt(whole + fraction.padEnd(2, '0')) > BigInt(Number.MAX_SAFE_INTEGER)
    )
      return 'Слишком большая сумма.';
  }
  if (min !== undefined && Number(text) < min)
    return `Значение должно быть не меньше ${String(min).replace('.', ',')}.`;
  if (max !== undefined && Number(text) > max)
    return `Значение должно быть не больше ${String(max).replace('.', ',')}.`;
  return '';
}
