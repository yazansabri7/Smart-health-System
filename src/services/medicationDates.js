import { compareBackendTimestamps, parseBackendTimestamp } from './backendTimestamps.js';

const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function sortMedicationsNewestFirst(medications) {
  return [...medications].sort((first, second) => compareBackendTimestamps(second.createdAt, first.createdAt));
}

export function formatMedicationCreatedAt(value) {
  const date = parseBackendTimestamp(value);
  return date ? dateFormatter.format(date) : null;
}
