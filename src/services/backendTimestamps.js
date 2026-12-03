// Display parsing only. Pagination cursors must always retain their raw strings.
export function parseBackendTimestamp(value) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,7}))?(Z|[+-]\d{2}:\d{2})?$/.exec(text);
  if (!match) return null;
  const [year, month, day, hour, minute, second] = match.slice(1, 7).map(Number);
  const leap = year % 400 === 0 || (year % 4 === 0 && year % 100 !== 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month < 1 || month > 12 || day < 1 || day > days[month - 1] || hour > 23 || minute > 59 || second > 59) return null;
  const date = new Date(match[8] ? text : `${text}Z`);
  return Number.isFinite(date.getTime()) ? date : null;
}

export function compareBackendTimestamps(first, second) {
  const firstDate = parseBackendTimestamp(first);
  const secondDate = parseBackendTimestamp(second);
  if (!firstDate) return secondDate ? -1 : 0;
  if (!secondDate) return 1;
  const milliseconds = firstDate.getTime() - secondDate.getTime();
  if (milliseconds) return milliseconds;
  // Retain the four fractional digits beyond JavaScript's millisecond precision.
  const remainder = value => Number((/\.(\d+)/.exec(value)?.[1] || '').padEnd(7, '0').slice(3));
  return remainder(first) - remainder(second);
}
