import test from 'node:test';
import assert from 'node:assert/strict';
import { getDashboardReadings, getMyReadings, getPatientReadings, selectReadingPages } from '../src/api/readings.js';

const now = Date.parse('2026-12-03T12:00:00Z');
const reading = (id, age = 1) => ({ id, timestamp: new Date(now - age * 86400000).toISOString(), bloodPressure: id % 2 ? { systolic: 120, diastolic: 80 } : null, glucoseReading: id % 2 ? null : { glucoseLevel: 100 } });

test('dashboard loads more than 100 readings across pages, deduplicates IDs, and stops at the 30-day boundary', async () => {
  const batches = [Array.from({ length: 200 }, (_, index) => reading(500 - index)), [reading(301), ...Array.from({ length: 198 }, (_, index) => reading(300 - index, 10)), reading(1, 31)]];
  const calls = [];
  const client = { get: async (path, options) => { calls.push({ path, ...options.params }); return { data: { success: true, data: batches[options.params.page - 1] } }; } };
  const result = await getDashboardReadings({ now }, client);
  assert.equal(result.length, 398);
  assert.equal(new Set(result.map(item => item.id)).size, 398);
  assert.equal(result[0].id, 500);
  assert.deepEqual(calls, [{ path: '/Readings/my', page: 1, pageSize: 200 }, { path: '/Readings/my', page: 2, pageSize: 200 }]);
  assert.ok(result.some(item => item.bloodPressure === null));
  assert.ok(result.some(item => item.glucoseReading === null));
});

test('exact multiples request an empty final page and an empty dataset is valid', async () => {
  const calls = [];
  const client = { get: async (_path, { params }) => { calls.push(params.page); return { data: { success: true, data: params.page === 1 ? Array.from({ length: 200 }, (_, i) => reading(200 - i)) : [] } }; } };
  assert.equal((await getDashboardReadings({ now }, client)).length, 200);
  assert.deepEqual(calls, [1, 2]);
  assert.deepEqual(await getDashboardReadings({ now }, { get: async () => ({ data: { success: true, data: [] } }) }), []);
});

test('dashboard rejects failed, stalled and aborted pagination rather than returning partial data', async () => {
  const full = Array.from({ length: 200 }, (_, i) => reading(200 - i));
  await assert.rejects(getDashboardReadings({ now }, { get: async (_path, { params }) => {
    if (params.page === 2) throw new Error('Synthetic intermediate failure');
    return { data: { success: true, data: full } };
  } }), /intermediate/);
  await assert.rejects(getDashboardReadings({ now }, { get: async () => ({ data: { success: true, data: full } }) }), /did not advance/);
  const controller = new AbortController();
  let calls = 0;
  await assert.rejects(getDashboardReadings({ now, signal: controller.signal }, { get: async () => {
    calls++; controller.abort(); return { data: { success: true, data: full } };
  } }));
  assert.equal(calls, 1);
});

test('dashboard pagination has a finite request budget and reports incomplete coverage explicitly', async () => {
  let calls = 0;
  await assert.rejects(getDashboardReadings({ now }, { get: async (_path, { params }) => {
    calls++;
    return { data: { success: true, data: Array.from({ length: 200 }, (_, index) => reading((51 - params.page) * 200 - index)) } };
  } }), /loading limit/);
  assert.equal(calls, 50);
});

test('date range is inclusive at 30 days, excludes future/invalid values, and preserves UTC fallback', async () => {
  const data = [reading(5, -1), reading(4, 0), { ...reading(3, 30), timestamp: '2026-11-03T12:00:00.0000000' }, reading(2, 31), { ...reading(1), timestamp: 'invalid' }];
  const result = await getDashboardReadings({ now }, { get: async () => ({ data: { success: true, data } }) });
  assert.deepEqual(result.map(item => item.id), [4, 3]);
});

test('Patient and Doctor endpoints preserve page parameters/cancellation and reject invalid bounds', async () => {
  const calls = [];
  const signal = new AbortController().signal;
  const client = { get: async (...args) => { calls.push(args); return { data: { success: true, data: [] } }; } };
  await getMyReadings({ page: 2, pageSize: 200, signal }, client);
  await getPatientReadings(28, { page: 2, pageSize: 200, signal }, client);
  assert.deepEqual(calls, [['/Readings/my', { signal, params: { page: 2, pageSize: 200 } }], ['/Readings/patient/28', { signal, params: { page: 2, pageSize: 200 } }]]);
  for (const options of [{ page: 0 }, { pageSize: 201 }, { pageSize: 0 }, { page: 1.5 }]) {
    await assert.rejects(getMyReadings(options, client), /Page must be/);
    await assert.rejects(getPatientReadings(28, options, client), /Page must be/);
  }
  assert.equal(calls.length, 2);
  assert.deepEqual(selectReadingPages({ pages: [[reading(3), reading(2)], [reading(2), reading(1)], []] }).map(item => item.id), [3, 2, 1]);
});
