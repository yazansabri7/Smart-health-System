import test from 'node:test';
import assert from 'node:assert/strict';
import { docregisterSchema, registerSchema } from '../src/validations/authSchemas.js';
import { registerDoctor } from '../src/api/account.js';
import { api } from '../src/api/client.js';

const doctor = { fullName: 'Synthetic Doctor', userName: 'synthetic.doctor', email: 'doctor@example.invalid',
  password: 'Synthetic1!', confirmPassword: 'Synthetic1!', specialization: 'Cardiology',
  dateOfBirth: '2000-01-01', gender: 'Male', certificate: new Blob(['synthetic certificate']),
  city: 'Nablus', phoneNumber: '0591234567' };

for (const [field, message] of [['city', 'City is required.'], ['phoneNumber', 'Phone number is required.']]) {
  test(`doctor ${field} rejects missing, null, empty and whitespace-only values`, async () => {
    for (const value of [undefined, null, '', '   ']) {
      await assert.rejects(docregisterSchema.validate({ ...doctor, [field]: value }), error => error.path === field && error.message === message);
    }
  });
}

test('doctor contact validation trims strings and preserves phone zeros and international prefixes', async () => {
  for (const phoneNumber of ['0591234567', '+44 020 1234 5678', '0033 1 23 45 67 89']) {
    const values = await docregisterSchema.validate({ ...doctor, city: '  Nablus  ', phoneNumber: `  ${phoneNumber}  ` });
    assert.equal(values.city, 'Nablus');
    assert.equal(values.phoneNumber, phoneNumber);
    assert.equal(typeof values.phoneNumber, 'string');
  }
  assert.equal(await registerSchema.fields.phoneNumber.isValid('0512345678'), true);
  assert.equal(await registerSchema.fields.phoneNumber.isValid('+44 020 1234 5678'), false, 'existing Patient validation remains unchanged');
});

test('doctor registration sends trimmed exact multipart contact keys and retains all original fields', async () => {
  const originalPost = api.post;
  let calls = 0;
  try {
    api.post = async (url, data) => {
      calls++;
      assert.equal(url, '/Account/RegisterDoctor');
      assert.ok(data instanceof FormData);
      assert.equal(data.get('City'), 'Nablus');
      assert.equal(data.get('PhoneNumber'), '+44 020 1234 5678');
      assert.equal(data.has('city'), false);
      assert.equal(data.has('phoneNumber'), false);
      for (const field of ['fullName', 'userName', 'email', 'password', 'confirmPassword', 'specialization', 'dateOfBirth', 'gender']) {
        assert.equal(data.get(field), doctor[field]);
      }
      assert.equal(await data.get('CertificateFile').text(), 'synthetic certificate');
      return { data: { success: true } };
    };
    assert.deepEqual(await registerDoctor({ ...doctor, city: '  Nablus  ', phoneNumber: '  +44 020 1234 5678  ' }), { success: true });
    assert.equal(calls, 1);
  } finally { api.post = originalPost; }
});
