import test from 'node:test';
import assert from 'node:assert/strict';
import { medicationSchema } from '../src/validations/medicationSchema.js';
import { sortMedicationsNewestFirst, formatMedicationCreatedAt } from '../src/services/medicationDates.js';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import useGetMedications from '../src/hooks/useGetMedications.js';
import usePatientMedications from '../src/hooks/usePatientMedications.js';
import { authSession } from '../src/auth/session.js';

const medication = { name: 'Synthetic medication', dosage: 'As prescribed', frequency: 'Per prescription' };

test('medications sort by creation instant, including offsets; missing dates are last and cache is untouched', () => {
  const medications = Object.freeze([
    Object.freeze({ id: 90, createdAt: '2026-11-17T12:00:00Z' }),
    Object.freeze({ id: 100, createdAt: null }),
    Object.freeze({ id: 1, createdAt: '2026-11-17T15:30:00+02:00' }),
    Object.freeze({ id: 200, createdAt: 'invalid' }),
    Object.freeze({ id: 5, createdAt: '2026-11-17T13:30:00Z' }),
  ]);
  assert.deepEqual(sortMedicationsNewestFirst(medications).map(item => item.id), [1, 5, 90, 100, 200]);
  assert.deepEqual(medications.map(item => item.id), [90, 100, 1, 200, 5]);
});

test('adding, editing, deleting, and reloading use persistent createdAt rather than IDs or updatedAt', () => {
  const old = { id: 900, createdAt: '2026-11-17T12:00:00Z' };
  const newer = { id: 800, createdAt: '2026-11-18T12:00:00Z' };
  const newest = { id: 1, createdAt: '2026-11-19T12:00:00Z' };
  const edited = { ...old, dosage: 'Updated prescription text', updatedAt: '2026-12-03T12:00:00Z' };
  const afterAdd = sortMedicationsNewestFirst([edited, newer, newest]);
  assert.deepEqual(afterAdd.map(item => item.id), [1, 800, 900]);
  assert.equal(afterAdd[2].createdAt, old.createdAt);
  const afterDelete = afterAdd.filter(item => item.id !== 800);
  assert.deepEqual(sortMedicationsNewestFirst(JSON.parse(JSON.stringify(afterDelete))).map(item => item.id), [1, 900]);
});

test('creation labels follow the existing local Intl format and hide absent or invalid timestamps', () => {
  const value = '2026-11-17T15:30:00+02:00';
  assert.equal(formatMedicationCreatedAt(value), new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)));
  assert.ok(formatMedicationCreatedAt('1970-01-01T00:00:00Z'));
  for (const invalid of [null, undefined, '', '   ', 'invalid', 0, false, {}]) {
    assert.equal(formatMedicationCreatedAt(invalid), null);
  }
  assert.deepEqual(sortMedicationsNewestFirst([]), []);
});

for (const role of ['Patient', 'Doctor']) {
  test(`${role} medication hook selects newest first without modifying the account-specific cache`, () => {
    const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
    authSession.establish(`${encode({ alg: 'HS256' })}.${encode({ role, exp: Math.floor(Date.now()/1000)+600 })}.c2ln`, authSession.getSnapshot().version);
    const version = authSession.getSnapshot().version;
    const key = role === 'Patient' ? ['medications', version] : ['patientMedications', version, 28];
    const client = new QueryClient();
    const original = [{ id: 1, createdAt: '2026-11-17T12:00:00Z' }, { id: 2, createdAt: '2026-11-18T12:00:00Z' }];
    client.setQueryData(key, original);
    let query;
    const useMedications = role === 'Patient' ? useGetMedications : usePatientMedications;
    function Probe() { query = useMedications(28); return null; }
    try {
      renderToString(React.createElement(QueryClientProvider, { client }, React.createElement(Probe)));
      assert.deepEqual(query.data.map(item => item.id), [2, 1]);
      assert.deepEqual(client.getQueryData(key), original);
    } finally { client.clear(); authSession.logout(); }
  });
}

test('medication validation trims all prescription text without adding fields', async () => {
  const result = await medicationSchema.validate({
    name: ` ${medication.name} `,
    dosage: ` ${medication.dosage} `,
    frequency: ` ${medication.frequency} `,
  });
  assert.deepEqual(result, medication);
});

for (const field of ['name', 'dosage', 'frequency']) {
  test(`${field} rejects empty, missing, null, and excessive text`, async () => {
    for (const value of ['', '   ', undefined, null, 'x'.repeat(201)]) {
      await assert.rejects(medicationSchema.validate({ ...medication, [field]: value }));
    }
    assert.equal(await medicationSchema.isValid({ ...medication, [field]: 'x'.repeat(200) }), true);
  });
}
