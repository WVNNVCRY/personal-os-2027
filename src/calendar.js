// Calendar days follow the device's local timezone; elapsed timers use UTC instants.
export function dateKey(now = Date.now()) {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function dayNumber(date) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    date < '1900-01-01' ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date + 'T00:00:00Z').toISOString().slice(0, 10) !== date
  )
    throw Error('Проверьте дату');
  return Date.parse(date + 'T00:00:00Z') / 86400000;
}
