import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';

// Exercises the real dashboard with synthetic account-scoped React Query data.
export async function runDashboardBrowserTests({ evaluate, login, check, getRequests, getCancelledRequests, setFailPage }) {
  await login('Patient');
  await check(`document.querySelector('main').textContent.includes('Reading statistics and charts cover the last 30 days.')`, 'dashboard declares the completed 30-day scope');
  const weekly = `[...document.querySelectorAll('main .MuiPaper-root')].find(item => item.textContent.includes('Readings (last 7 days)'))`;
  await check(`${weekly}?.querySelector('.MuiTypography-h4')?.textContent === '260'`, 'dashboard includes more than 100 readings across multiple API pages');
  assert.deepEqual(getRequests(), [1, 2]);
  assert.ok(getCancelledRequests().length <= 1 && getCancelledRequests().every(page => page === 1), 'StrictMode may cancel its initial page-one request, but never duplicate completed pages');
  setFailPage(2);
  await evaluate(`import('/src/api/queryClient.js').then(({queryClient})=>queryClient.invalidateQueries({queryKey:['myReadings']}))`);
  await check(`${weekly}?.textContent.includes('Unable to load') && !document.querySelector('main').textContent.includes('Reading statistics and charts cover the last 30 days.')`, 'failed intermediate page does not claim complete statistics');
  setFailPage(null);
  await evaluate(`[...document.querySelectorAll('main button')].find(button => button.textContent === 'Try again').click()`);
  await check(`${weekly}?.querySelector('.MuiTypography-h4')?.textContent === '260'`, 'dashboard retry restores a complete date-range dataset');
  await evaluate(`(async () => {
    const { queryClient } = await import('/src/api/queryClient.js');
    const { authSession } = await import('/src/auth/session.js');
    const now = Date.now();
    const reading = (id, daysAgo, systolic) => ({ id, timestamp: new Date(now - daysAgo * 86400000).toISOString(), bloodPressure: { systolic, diastolic: 80 }, glucoseReading: null });
    const data = Object.freeze([
      reading(1, 1, 120), reading(2, 8, 121), reading(3, 40, 122),
      reading(4, -1, 220), { ...reading(5, 0, 230), timestamp: 'invalid' },
    ]);
    queryClient.setQueryData(['myReadings', authSession.getSnapshot().version, 'dashboard'], { readings: data, asOf: now });
    window.__dashboardReadings = data;
  })()`);
  await check(`${weekly}?.querySelector('.MuiTypography-h4')?.textContent === '1'`, 'weekly count excludes older, invalid, and future timestamps');
  const pressure = `[...document.querySelectorAll('main .MuiPaper-root')].find(item => item.textContent.includes('Blood pressure') && !item.textContent.includes('last 30 days'))`;
  await check(`${pressure}?.querySelector('.MuiTypography-h4')?.textContent === '120/80'`, 'latest pressure excludes invalid and future records');
  await check(`document.querySelector('main').textContent.includes('Reading statistics and charts cover the last 30 days.')`, 'scope label does not claim an all-time total');
  await check(`window.__dashboardReadings.map(item => item.id).join(',') === '1,2,3,4,5'`, 'dashboard filtering leaves cached data unchanged');
  await delay(3200);
  await check(`document.querySelector('main').textContent.includes('Reading statistics and charts cover the last 30 days.')`, 'data scope information remains persistent');
  console.log('PASS dashboard scope and date-window checks use mocked data only');
}
