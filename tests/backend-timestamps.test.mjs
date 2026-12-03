import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBackendTimestamp, compareBackendTimestamps } from '../src/services/backendTimestamps.js';
import { formatMedicationCreatedAt, sortMedicationsNewestFirst } from '../src/services/medicationDates.js';

test('backend date-times support UTC, seven fractional digits, explicit offsets and timezone-less UTC fallback', () => {
  const expected = '2026-12-03T10:15:30.123Z';
  for (const value of ['2026-12-03T10:15:30.1234567Z', '2026-12-03T10:15:30.1234567', '2026-12-03T12:15:30.1234567+02:00']) {
    assert.equal(parseBackendTimestamp(value).toISOString(), expected);
    assert.equal(formatMedicationCreatedAt(value), new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(expected)));
  }
  for (const value of [null, undefined, '', 'invalid', '2026-02-30T10:00:00', '2026-13-03T10:00:00', '2026-12-03T24:00:00', '2000-01-01']) {
    assert.equal(parseBackendTimestamp(value), null, 'missing/invalid timestamps and date-only values are not rewritten');
  }
});

test('ordering retains sub-millisecond precision independently of display parsing', () => {
  const early = '2026-12-03T10:15:30.1234567Z';
  const later = '2026-12-03T10:15:30.1234568Z';
  assert.equal(parseBackendTimestamp(early).getTime(), parseBackendTimestamp(later).getTime());
  assert.ok(compareBackendTimestamps(later, early) > 0);
  assert.equal(compareBackendTimestamps(early, '2026-12-03T12:15:30.1234567+02:00'), 0);
  assert.deepEqual(sortMedicationsNewestFirst([{ id: 1, createdAt: early }, { id: 2, createdAt: later }]).map(item => item.id), [2, 1]);
  assert.equal(early, '2026-12-03T10:15:30.1234567Z', 'raw cursor strings remain untouched');
});
