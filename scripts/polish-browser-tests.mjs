import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';

// Synthetic responses use only fields already consumed by existing pages.
export function polishResponse(path) {
  const profile = { fullName: 'Synthetic Healthcare Participant With A Long Name', userName: 'synthetic', email: 'synthetic@example.invalid', phoneNumber: '0590000000', city: 'Synthetic City', profilePicture: null };
  if (/\/(?:Doctor\/Doctor|Admin\/Admin|patient\/patient)\/profile$/i.test(path)) return { success: true, data: { ...profile, activePatientsCount: 1, maxPatients: 10, isAvailable: true } };
  if (path.endsWith('/Doctor/Doctor/MyPatients')) return { success: true, data: [{ patientId: 28, ...profile, age: 26, height: 170, weight: 70 }] };
  if (path.endsWith('/Readings/my')) return { success: true, data: [1, 2, 3].map(id => ({ id, timestamp: new Date(Date.now() - id * 86400000).toISOString(), bloodPressure: { systolic: 120, diastolic: 80 }, glucoseReading: { glucoseLevel: 100 } })) };
  if (path.endsWith('/Doctor/Doctor/PatientDetails/28')) return { success: true, data: { ...profile, height: 170, weight: 70, age: 26 } };
  if (path.endsWith('/Readings/patient/28')) return { success: true, data: [{ id: 1, timestamp: '2026-12-03T10:00:00Z', bloodPressure: { systolic: 120, diastolic: 80 }, glucoseReading: null }] };
  if (path.endsWith('/Medications/patient/28')) return { success: true, data: [{ id: 1, name: 'Synthetic prescribed medication', dosage: 'Prescription instructions', frequency: 'Prescription instructions', createdAt: '2026-12-03T10:00:00Z' }] };
  if (path.endsWith('/Admin/Admin/users')) return { success: true, data: { items: [{ id: 'synthetic-user', ...profile, role: 'Patient', status: 'active', createdAt: '2026-12-03T10:00:00Z' }], totalCount: 1 } };
  if (path.endsWith('/Admin/Admin/audit-logs')) return { success: true, data: { items: [{ id: 1, action: 'DoctorApproved', actorName: profile.fullName, targetName: profile.fullName, createdAt: '2026-12-03T10:00:00Z', reason: 'Synthetic review' }], totalCount: 1 } };
  if (path.endsWith('/Admin/Admin/doctors')) return { success: true, data: [{ doctorId: 17, ...profile, specialization: 'Cardiology', registeredAt: '2026-12-03T10:00:00Z' }] };
  if (path.endsWith('/Admin/Admin/stats')) return { success: true, data: { totalPatients: 1, totalDoctors: 1, totalUsers: 3, doctorsPending: 1, doctorsApproved: 0, doctorsRejected: 0, activeUsers: 3, blockedUsers: 0, deletedUsers: 0 } };
}

export async function runPolishBrowserTests({ evaluate, navigate, login, check, send }) {
  const phase = process.env.POLISH_PHASE || 'after';
  const directory = join(tmpdir(), 'smartdhp-task07-visual');
  mkdirSync(directory, { recursive: true });
  const findings = [];
  let cases = 0;
  const routes = {
    Patient: ['/patient', '/patient/readings', '/patient/medications', '/patient/available-doctors', '/patient/doctors', '/patient/messages', '/patient/profile'],
    Doctor: ['/doctor', '/doctor/patients', '/doctor/patients/28', '/doctor/messages', '/doctor/profile'],
    Admin: ['/admin', '/admin/users', '/admin/doctors', '/admin/doctors/new', '/admin/audit-logs', '/admin/profile'],
  };
  for (const [role, pages] of Object.entries(routes)) {
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await login(role);
    for (const mode of ['light', 'dark']) {
      await evaluate(`(() => { const button = document.querySelector('[aria-label="Switch to ${mode} mode"]'); if (button) button.click(); })()`);
      for (const width of [320, 375, 425, 768, 1024, 1440]) {
        await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
        for (const path of pages) {
          await evaluate(`import('/src/router.jsx').then(({default:router}) => router.navigate(${JSON.stringify(path)}))`);
          await evaluate('window.scrollTo(0, 0)');
          await check(`location.pathname === ${JSON.stringify(path)} && !!document.querySelector('main h2')`, `${role} ${mode} ${width}px ${path}: page available`);
          await delay(150);
          const issues = await evaluate(`(() => {
            const visible = element => element.getBoundingClientRect().width > 0 && getComputedStyle(element).visibility !== 'hidden';
            const main = document.querySelector('main');
            return {
              overflow: document.documentElement.scrollWidth > innerWidth + 1 || main.scrollWidth > main.clientWidth + 1,
              unnamed: [...document.querySelectorAll('button')].filter(visible).filter(button => !button.textContent.trim() && !button.getAttribute('aria-label') && !button.getAttribute('aria-labelledby') && !button.getAttribute('title')).length,
              tiny: [...document.querySelectorAll('header button')].filter(visible).filter(button => {const r=button.getBoundingClientRect(); return r.width < 40 || r.height < 40;}).length,
            };
          })()`);
          if (issues.overflow || issues.unnamed || issues.tiny) findings.push({ path, mode, width, ...issues });
          cases++;
          if (width === 320 && ((path === '/doctor/patients/28' && mode === 'light') || (path === '/admin/audit-logs' && mode === 'dark'))) {
            const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
            writeFileSync(join(directory, `${phase}-${role.toLowerCase()}-${mode}-320.png`), Buffer.from(shot.data, 'base64'));
          }
        }
      }
      await check(`(() => {
        const main = document.querySelector('main');
        let parent = main;
        while (parent && ['rgba(0, 0, 0, 0)', 'transparent'].includes(getComputedStyle(parent).backgroundColor)) parent = parent.parentElement;
        const luminance = color => color.match(/[\\d.]+/g).slice(0, 3).map(Number).map(value => {const s=value/255; return s<=0.04045?s/12.92:((s+0.055)/1.055)**2.4;}).reduce((sum,value,index)=>sum+value*[0.2126,0.7152,0.0722][index],0);
        const text=luminance(getComputedStyle(main).color), background=luminance(getComputedStyle(parent).backgroundColor);
        return (Math.max(text,background)+0.05)/(Math.min(text,background)+0.05) >= 4.5;
      })()`, `${role} ${mode}: primary text contrast sample exceeds 4.5:1`);
    }
    await send('Emulation.setDeviceMetricsOverride', { width: 320, height: 900, deviceScaleFactor: 1, mobile: false });
    const dialogPath = { Patient: '/patient/medications', Doctor: '/doctor/patients/28', Admin: '/admin/doctors' }[role];
    await evaluate(`import('/src/router.jsx').then(({default:router}) => router.navigate(${JSON.stringify(dialogPath)}))`);
    const selector = { Patient: 'main button[aria-label^="Edit "]', Doctor: 'main button', Admin: 'main button[aria-label^="Approve "]' }[role];
    const button = role === 'Doctor' ? `[...document.querySelectorAll('main button')].find(button => button.textContent.includes('Remove patient'))` : `document.querySelector(${JSON.stringify(selector)})`;
    await check(`!!(${button})`, `${role}: confirmation/edit control available`);
    await evaluate(`window.__dialogReturnFocus = ${button}; window.__dialogReturnFocus.focus(); window.__dialogReturnFocus.click()`);
    await check(`(() => {const dialog=document.querySelector('[role="dialog"]'); if(!dialog) return false; const r=dialog.getBoundingClientRect();return dialog.contains(document.activeElement) && r.left>=0 && r.right<=innerWidth && dialog.scrollWidth<=dialog.clientWidth+1;})()`, `${role}: dialog fits 320px and receives focus`);
    for (let index = 0; index < 5; index++) {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
      assert.equal(await evaluate(`document.querySelector('[role="dialog"]').contains(document.activeElement)`), true, 'Tab focus stays inside the dialog');
    }
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await check(`!document.querySelector('[role="dialog"]') && document.activeElement === window.__dialogReturnFocus`, `${role}: Escape cancels and restores focus`);
  }
  for (const path of ['/login', '/register', '/docregister', '/resubmit-certificate', '/sendcode', '/resetpassword']) {
    await navigate(path);
    await check(`!!document.querySelector('form')`, `${path}: lazy form is ready`);
    await check(`[...document.querySelectorAll('input[name]:not([type="hidden"]):not([type="file"]):not([aria-hidden="true"])')].every(input => input.labels?.length || input.getAttribute('aria-label') || input.getAttribute('aria-labelledby'))`, `${path}: text inputs have accessible names`);
    await check(`[...document.querySelectorAll('[role="combobox"]')].every(input => input.getAttribute('aria-label') || input.getAttribute('aria-labelledby')?.split(' ').some(id => document.getElementById(id)?.textContent.trim()))`, `${path}: select controls have accessible names`);
    for (const width of [320, 375, 425, 768, 1024, 1440]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
      await delay(60);
      if (await evaluate('document.documentElement.scrollWidth > innerWidth + 1')) findings.push({ path, width, overflow: true });
      cases++;
    }
  }
  writeFileSync(join(directory, `${phase}-findings.json`), JSON.stringify({ cases, findings }, null, 2));
  console.log(JSON.stringify({ phase, cases, findings, screenshots: directory }));
  if (phase !== 'before') assert.deepEqual(findings, [], 'responsive pages, named controls and navbar touch targets');
}
