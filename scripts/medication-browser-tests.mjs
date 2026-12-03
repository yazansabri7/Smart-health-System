import assert from 'node:assert/strict';

// Reuses the existing browser harness and mocked medication CRUD endpoints.
export async function runMedicationBrowserTests({ evaluate, navigate, login, check, fillField, send }) {
  const names = `Array.from(document.querySelectorAll('main h4')).map(item => item.textContent)`;
  async function expectOrder(expected, label) {
    await check(`JSON.stringify(${names}) === ${JSON.stringify(JSON.stringify(expected))}`, label);
  }
  const initialOrder = ['Synthetic medication B', 'Synthetic medication A', 'Missing date', 'Invalid date'];
  await login('Patient');
  await navigate('/patient/medications');
  await expectOrder(initialOrder, 'patient medications sort by server creation time; missing dates last');
  await check(`[...document.querySelectorAll('main h4')].filter(item => ['Missing date','Invalid date'].includes(item.textContent)).every(item => !item.parentElement.textContent.includes('Added on'))`, 'missing and invalid dates do not show fabricated timestamps');
  await check(`document.querySelector('main h4').parentElement.textContent.includes('Added on: ' + new Intl.DateTimeFormat(undefined, { dateStyle:'medium', timeStyle:'short' }).format(new Date('2026-11-18T12:00:00Z')))`, 'creation label uses the browser locale and timezone');
  await fillField('name', 'Synthetic newest medication');
  await fillField('dosage', 'Prescription');
  await fillField('frequency', 'Instructions');
  await evaluate(`document.querySelector('main button[type="submit"]').click()`);
  const newOrder = ['Synthetic newest medication', ...initialOrder];
  await expectOrder(newOrder, 'successful POST automatically refetches and places new medication first');
  await check(`document.querySelector('main h4').parentElement.textContent.includes('Added on: ' + new Intl.DateTimeFormat(undefined, { dateStyle:'medium', timeStyle:'short' }).format(new Date('2026-12-03T15:45:00Z')))`, 'new medication displays the mocked server-generated timestamp');
  const originalLabel = await evaluate(`[...document.querySelectorAll('main h4')].find(item => item.textContent === 'Synthetic medication A').parentElement.querySelector('p:last-of-type').textContent`);
  await evaluate(`document.querySelector('[aria-label="Edit Synthetic medication A"]').click()`);
  const dialog = `document.querySelector('[aria-labelledby="edit-medication-title"]')`;
  await check(`!!${dialog}`, 'edit dialog opens for older medication');
  await evaluate(`${dialog}.querySelector('input[name="dosage"]').focus(); ${dialog}.querySelector('input[name="dosage"]').select()`);
  await send('Input.insertText', { text: 'Updated prescription text' });
  await evaluate(`${dialog}.querySelector('button[type="submit"]').click()`);
  await check(`!${dialog} && document.querySelector('main').textContent.includes('Updated prescription text')`, 'PATCH refreshes updated medication');
  await expectOrder(newOrder, 'editing an older medication does not move it to the top');
  assert.equal(await evaluate(`[...document.querySelectorAll('main h4')].find(item => item.textContent === 'Synthetic medication A').parentElement.querySelector('p:last-of-type').textContent`), originalLabel);
  await evaluate(`document.querySelector('[aria-label="Delete Synthetic medication B"]').click()`);
  const confirmation = `document.querySelector('[aria-labelledby="delete-medication-title"]')`;
  await check(`!!${confirmation}`, 'delete confirmation opens');
  await evaluate(`[...${confirmation}.querySelectorAll('button')].find(button => button.textContent === 'Delete').click()`);
  const remaining = ['Synthetic newest medication', 'Synthetic medication A', 'Missing date', 'Invalid date'];
  await expectOrder(remaining, 'deletion preserves remaining creation order');
  await navigate('/patient/medications');
  await expectOrder(remaining, 'full browser navigation preserves timestamps and ordering');
  await login('Patient');
  await navigate('/patient/medications');
  await expectOrder(remaining, 'subsequent login preserves server-backed ordering');
  await login('Doctor');
  await navigate('/doctor/patients/28');
  await expectOrder(remaining, 'doctor patient medication view uses the same ordering');
  await check(`document.querySelector('main h4').parentElement.textContent.includes('Added on: ' + new Intl.DateTimeFormat(undefined, { dateStyle:'medium', timeStyle:'short' }).format(new Date('2026-12-03T15:45:00Z')))`, 'doctor view uses the same creation label');
  console.log('PASS medication timestamps and CRUD ordering in a real browser with synthetic API responses only');
}
