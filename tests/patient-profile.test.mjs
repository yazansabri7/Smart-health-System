import test from 'node:test';
import assert from 'node:assert/strict';
import { patientProfileSchema } from '../src/validations/patientProfileSchema.js';

for (const [field, value, expected] of [
  ['weight', '75.5', 75.5], ['height', '180.5', 180.5],
  ['fullName', ' New Name ', 'New Name'], ['city', ' Nablus ', 'Nablus'],
  ['phoneNumber', '0591234567', '0591234567'],
]) {
  test(`partial profile validation: ${field} ignores unchanged missing fields`, async () => {
    const result = await patientProfileSchema.pick([field]).validate({
      fullName: '', phoneNumber: '', city: '', height: '', weight: '', [field]: value,
    });
    assert.equal(result[field], expected);
  });
}

test('modified required text cannot be cleared', async () => {
  for (const field of ['fullName', 'phoneNumber']) {
    for (const value of ['', '   ', null]) {
      await assert.rejects(patientProfileSchema.pick([field]).validate({ [field]: value }));
    }
  }
});

test('modified measurements reject empty, nonfinite, zero and negative values', async () => {
  for (const field of ['height', 'weight']) {
    for (const value of ['', ' ', null, 'invalid', NaN, Infinity, -Infinity, 0, -1]) {
      await assert.rejects(patientProfileSchema.pick([field]).validate({ [field]: value }));
    }
  }
});

test('optional city may be intentionally cleared', async () => {
  const values = await patientProfileSchema.pick(['city']).validate({ city: '   ' });
  assert.equal(values.city, '');
});
