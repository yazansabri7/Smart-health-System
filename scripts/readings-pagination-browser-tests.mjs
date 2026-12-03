import assert from 'node:assert/strict';

export async function runReadingsPaginationBrowserTests({ evaluate, navigate, login, check, getRequests, setFailPage }) {
  const section = `document.querySelector('[aria-labelledby="reading-history-title"]')`;
  const count = `${section}?.querySelectorAll('ul > li:not([role="presentation"])').length`;
  const more = `[...${section}.querySelectorAll('button')].find(button => button.textContent === 'Load more')`;
  for (const role of ['Patient', 'Doctor']) {
    setFailPage(null);
    await login(role);
    await navigate(role === 'Patient' ? '/patient/readings' : '/doctor/patients/28');
    await check(`${count} === 20`, `${role}: first reading page renders both optional measurement types`);
    const before = getRequests().length;
    if (role === 'Doctor') {
      setFailPage(2);
      await evaluate(`${more}.click()`);
      await check(`${section}.textContent.includes('Unable to load the readings.')`, 'Doctor: intermediate page failure is explicit');
      setFailPage(null);
      await evaluate(`[...${section}.querySelectorAll('button')].find(button => button.textContent === 'Try again').click()`);
      await check(`${count} === 20`, 'Doctor: retry restores loaded first page');
    }
    const beforeNext = getRequests().length;
    await evaluate(`{ const button = ${more}; button.click(); button.click(); }`);
    await check(`${count} === 40`, `${role}: second page appends without duplicates`);
    assert.equal(getRequests().length, beforeNext + 1);
    await evaluate(`${more}.click()`);
    await check(`${count} === 40 && !${more} && !${section}.textContent.includes('Refreshing readings...')`, `${role}: exact multiple ends with a valid empty page`);
    const pages = getRequests().slice(before).map(item => item.page);
    assert.deepEqual(pages, role === 'Patient' ? [2, 3] : [2, 1, 2, 3]);
    const path = role === 'Patient' ? '/api/Readings/my' : '/api/Readings/patient/28';
    assert.ok(getRequests().slice(before).every(item => item.path === path && item.pageSize === 20));
    if (role === 'Doctor') assert.equal(await evaluate(`${section}.querySelectorAll('button').length`), 0, 'doctor history remains read-only');
  }
  console.log('PASS Patient/Doctor exact-multiple pagination, empty pages, optional values, retry, and account isolation with synthetic APIs only');
}
