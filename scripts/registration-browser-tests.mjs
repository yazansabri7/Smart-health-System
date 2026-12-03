import assert from 'node:assert/strict';

// Uses synthetic requests only; covers required doctor contact fields and existing registration.
export async function runRegistrationBrowserTests({ evaluate, navigate, check, fillField, selectOption, send, getRequests }) {
  for (const path of ['/register', '/docregister']) {
    await navigate(path);
    const fields = { fullName: 'Synthetic User', userName: 'synthetic.user', email: 'synthetic@example.invalid',
      password: 'Synthetic1!', confirmPassword: 'Synthetic1!' };
    if (path === '/register') Object.assign(fields, { phoneNumber: '0512345678', city: 'Nablus', age: '26', height: '170', weight: '70' });
    for (const [name, value] of Object.entries(fields)) await fillField(name, value);
    if (path === '/docregister') {
      await evaluate(`(() => {
        const input = document.querySelector('input[type="file"][name="certificate"]');
        const data = new DataTransfer();
        data.items.add(new File(['synthetic certificate'], 'certificate.pdf', { type: 'application/pdf' }));
        input.files = data.files; input.dispatchEvent(new Event('change', { bubbles: true }));
      })()`);
    }
    await evaluate(`(() => {
      const input = document.querySelector('input[name="dateOfBirth"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '2000-01-01');
      input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await selectOption('gender', 'Male');
    if (path === '/docregister') await selectOption('specialization', 'Cardiology');
    if (path === '/docregister') {
      const beforeInvalid = getRequests().length;
      await check(`document.querySelector('input[name="city"]').required && document.querySelector('input[name="phoneNumber"]').required && document.querySelector('input[name="phoneNumber"]').type === 'tel'`, 'doctor contact inputs expose required text/phone semantics');
      for (const value of ['', '   ']) {
        if (value) {
          await fillField('city', value);
          await fillField('phoneNumber', value);
        }
        await evaluate(`document.querySelector('button[type="submit"]').click()`);
        await check(`document.body.textContent.includes('City is required.') && document.body.textContent.includes('Phone number is required.')`, 'empty or whitespace-only doctor contacts show inline errors');
        await check(`document.getElementById('doctor-city-error')?.textContent === 'City is required.' && document.querySelector('input[name="city"]').getAttribute('aria-describedby') === 'doctor-city-error'`, 'required inline error is associated with the city input');
        assert.equal(getRequests().length, beforeInvalid, 'invalid contact fields cannot submit');
      }
      Object.assign(fields, { city: '  Nablus  ', phoneNumber: '  +44 020 1234 5678  ' });
      await fillField('city', fields.city);
      await fillField('phoneNumber', fields.phoneNumber);
      for (const width of [320, 768, 1440]) {
        await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
        await check(`['city','phoneNumber'].every(name => {
          const input = document.querySelector('input[name="' + name + '"]');
          const field = input.closest('.MuiFormControl-root');
          const rect = field.getBoundingClientRect();
          return rect.left >= 0 && rect.right <= innerWidth && field.parentElement.textContent.includes('*');
        })`, width + 'px: required contact fields fit the registration layout');
      }
    }
    const before = getRequests().length;
    await evaluate(`document.querySelector('button[type="submit"]').click()`);
    await check(`document.querySelector('[role="dialog"]')?.textContent.includes(${JSON.stringify(path === '/register' ? 'successfully' : 'admin reviews your certificate')})`, `${path}: existing registration succeeds with mocked response`);
    assert.equal(getRequests().length, before + 1);
    const request = getRequests().at(-1);
    assert.equal(request.method, 'POST');
    assert.equal(request.path, path === '/register' ? '/api/Account/RegisterPatient' : '/api/Account/RegisterDoctor');
    for (const [key, value] of Object.entries(fields)) {
      const bodyKey = path === '/docregister' ? ({ city: 'City', phoneNumber: 'PhoneNumber' }[key] || key) : key;
      assert.equal(request.data[bodyKey], ['age', 'height', 'weight'].includes(key) ? Number(value) : value.trim());
    }
    assert.equal(request.data.dateOfBirth, '2000-01-01');
    assert.equal(request.data.gender, 'Male');
    if (path === '/docregister') {
      assert.equal(request.data.specialization, 'Cardiology');
      assert.equal(request.data.CertificateFile.fileName, 'certificate.pdf');
      assert.equal(Object.hasOwn(request.data, 'city'), false);
      assert.equal(Object.hasOwn(request.data, 'phoneNumber'), false);
    }
    console.log(`PASS ${path}: existing fields, confirmation, certificate where applicable, and single POST preserved`);
    if (path === '/register') {
      await evaluate(`import('/src/router.jsx').then(({default: router}) => router.navigate('/sendcode'))`);
      await check(`location.pathname === '/sendcode'`, 'leave successful registration before its delayed redirect');
      await new Promise(resolve => setTimeout(resolve, 10200));
      await check(`location.pathname === '/sendcode'`, 'unmounted registration cancels its delayed redirect');
    }
  }
}
