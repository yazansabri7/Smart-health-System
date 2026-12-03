import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Uses the existing Chrome/Vite harness with two isolated authenticated contexts.
export async function runConnectionBrowserTests({ controller, connect, origin, until, debugPort }) {
  let active = false;
  let noticeId = 100;
  let links = 0;
  const sessions = {};
  const notices = { Doctor: [], Patient: [] };
  const errors = [];
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const history = [{ id: 42, chatId: 91, senderId: '11111111-1111-1111-1111-111111111111',
    content: 'Preserved synthetic history', createdAt: '2026-12-03T10:00:00Z', isRead: true }];
  async function notify(role, type) {
    const notification = { id: ++noticeId, type, referenceId: type === 9 ? '91' : null,
      title: type === 1 ? 'New Patient Connected' : 'Patient Unlinked', message: 'Synthetic connection update', isRead: false, createdAt: '2026-12-03T10:15:00Z' };
    notices[role].unshift(notification);
    await sessions[role].evaluate(`window.__chatTest.notify(${JSON.stringify(notification)})`);
  }
  async function check(session, expression, label) {
    await until(() => session.evaluate(expression), label);
    console.log(`PASS ${label}`);
  }
  async function navigate(session, path) {
    await session.evaluate(`import('/src/router.jsx').then(({default:router})=>router.navigate(${JSON.stringify(path)}))`);
    await check(session, `location.pathname === ${JSON.stringify(path)}`, `navigate ${path} without reload`);
  }
  async function selectChat(session) {
    await until(() => session.evaluate(`!!document.querySelector('[aria-label="Conversations"] [role="button"]')`), 'conversation available');
    await session.evaluate(`document.querySelector('[aria-label="Conversations"] [role="button"]').click()`);
    await check(session, `document.querySelector('[role="log"]')?.textContent.includes('Preserved synthetic history')`, 'existing chat history visible');
  }
  try {
    for (const role of ['Doctor', 'Patient']) {
      const { browserContextId } = await controller.send('Target.createBrowserContext');
      const { targetId } = await controller.send('Target.createTarget', { url: 'about:blank', browserContextId });
      const tab = await connect(`ws://127.0.0.1:${debugPort}/devtools/page/${targetId}`);
      const session = { tab, browserContextId, async evaluate(expression) {
        const result = await tab.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
        if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
        return result.result.value;
      } };
      sessions[role] = session;
      tab.on('Runtime.exceptionThrown', () => errors.push(`${role}: browser exception`));
      tab.on('Fetch.requestPaused', async ({ requestId, request }) => {
        try {
          const url = new URL(request.url);
          if (url.origin === origin && url.pathname.endsWith('/@microsoft_signalr.js')) {
            await tab.send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'application/javascript' }],
              body: readFileSync('tests/fixtures/signalr-browser.js').toString('base64') });
            return;
          }
          if (url.origin === origin || ['data:', 'blob:'].includes(url.protocol)) {
            await tab.send('Fetch.continueRequest', { requestId }); return;
          }
          const headers = [{ name: 'Access-Control-Allow-Origin', value: '*' }, { name: 'Access-Control-Allow-Headers', value: '*' },
            { name: 'Access-Control-Allow-Methods', value: 'GET,POST,DELETE,OPTIONS' }, { name: 'Content-Type', value: 'application/json' }];
          if (request.method === 'OPTIONS') {
            await tab.send('Fetch.fulfillRequest', { requestId, responseCode: 204, responseHeaders: headers }); return;
          }
          let body = { data: [], success: true };
          let status = 200;
          if (url.pathname.startsWith('/api/')) assert.ok(request.headers.Authorization, 'authenticated Axios request');
          if (request.method === 'POST' && url.pathname === '/api/Patient/DoctorPatient/17') {
            assert.equal(role, 'Patient'); assert.ok(!request.postData, 'no fabricated body');
            assert.equal(active, false, 'no duplicate active connection');
            active = true; links++; await notify('Doctor', 1);
          } else if (request.method === 'DELETE' && url.pathname === '/api/Doctor/Doctor/MyPatients/28') {
            active = false; await notify('Patient', 9);
          } else if (/\/(Doctor|Patient)\/Chat$/.test(url.pathname)) {
            body.data = [{ id: 91, doctorId: 17, patientId: 28, isActive: active,
              fullName: role === 'Doctor' ? 'Synthetic Patient' : 'Synthetic Doctor', unreadMessagesCount: 0 }];
          } else if (url.pathname.endsWith('/Chat/91/Messages')) {
            body.data = history;
          } else if (url.pathname.endsWith('/Doctor/Doctor/MyPatients')) {
            body.data = active ? [{ patientId: 28, fullName: 'Synthetic Patient', profilePicture: null }] : [];
          } else if (/\/(?:Doctor\/Doctor\/PatientDetails|Readings\/patient|Medications\/patient)\/28$/.test(url.pathname)) {
            if (!active) {
              status = 400;
              body = { success: false, message: 'Patient is not assigned to this doctor.' };
            } else if (url.pathname.includes('/PatientDetails/')) {
              body.data = { fullName: 'Synthetic private details', patientId: 28 };
            } else if (url.pathname.includes('/Readings/')) {
              body.data = [{ id: 42, timestamp: '2026-12-03T10:00:00Z', bloodPressure: null, glucoseReading: { glucoseLevel: 101 } }];
            } else {
              body.data = [{ id: 43, name: 'Synthetic private medication', dosage: 'Prescription only', frequency: 'Prescription only' }];
            }
          } else if (url.pathname.endsWith('/Patient/Patient/AvailableDoctors')) {
            body.data = [{ id: 17, doctorName: 'Synthetic Doctor', isAvailable: true }];
          } else if (url.pathname.endsWith('/Doctor/Doctor/profile')) {
            body.data = { fullName: 'Synthetic Doctor', activePatientsCount: active ? 1 : 0, maxPatients: 10 };
          } else if (url.pathname.toLowerCase().endsWith('/patient/patient/profile')) {
            body = { fullName: 'Synthetic Patient' };
          } else if (url.pathname.endsWith('/Notifications/unread-count')) {
            body.data = notices[role].length;
          } else if (url.pathname.endsWith('/Notifications')) {
            body.data = { items: notices[role], hasMore: false };
          }
          await tab.send('Fetch.fulfillRequest', { requestId, responseCode: status, responseHeaders: headers, body: Buffer.from(JSON.stringify(body)).toString('base64') });
        } catch (error) {
          if (!/Invalid InterceptionId/.test(error.message)) errors.push(`${role}: ${error.message}`);
        }
      });
      await tab.send('Page.enable'); await tab.send('Runtime.enable');
      await tab.send('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] });
      await tab.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
      const jwt = `${encode({ alg: 'HS256' })}.${encode({ role, exp: Math.floor(Date.now()/1000)+600,
        'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier': role === 'Doctor' ? '11111111-1111-1111-1111-111111111111' : '22222222-2222-2222-2222-222222222222' })}.c2ln`;
      await tab.send('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('authToken', ${JSON.stringify(jwt)})` });
      await tab.send('Page.navigate', { url: `${origin}/${role.toLowerCase()}/messages` });
      await check(session, `!!window.__chatTest && !!document.querySelector('nav')`, `${role}: isolated authenticated dashboard`);
      await session.evaluate(`window.__documentIdentity = {}; window.__originalDocument = window.__documentIdentity`);
      await selectChat(session);
      await check(session, `document.querySelector('textarea[name="content"]').disabled`, `${role}: historical closed chat cannot send`);
    }
    const doctor = sessions.Doctor, patient = sessions.Patient;
    await navigate(patient, '/patient/available-doctors');
    async function addDoctor() {
      await check(patient, `!!document.querySelector('[aria-label="Add doctor Synthetic Doctor"]') && !document.querySelector('[aria-label="Add doctor Synthetic Doctor"]').disabled`, 'inactive historical chat permits reconnection');
      await patient.evaluate(`document.querySelector('[aria-label="Add doctor Synthetic Doctor"]').click()`);
      await check(patient, `document.querySelector('[aria-label="Add doctor Synthetic Doctor"]')?.textContent.includes('Already Connected')`, 'patient mutation refreshes Connected state');
      await check(doctor, `!document.querySelector('textarea[name="content"]').disabled`, 'type 1 reactivates already selected doctor conversation');
    }
    await addDoctor();
    await navigate(patient, '/patient/doctors');
    await check(patient, `!!document.querySelector('[aria-label="Message Synthetic Doctor"]')`, 'My Doctors shows the active connection');
    await navigate(patient, '/patient/available-doctors');
    await navigate(doctor, '/doctor/patients');
    await check(doctor, `!!document.querySelector('[aria-label="Remove Synthetic Patient"]')`, 'doctor sees newly connected patient');
    await doctor.evaluate(`document.querySelector('[aria-label="Remove Synthetic Patient"]').click()`);
    await check(doctor, `!!document.querySelector('[role="dialog"]')`, 'doctor removal confirmation');
    await doctor.evaluate(`[...document.querySelectorAll('[role="dialog"] button')].find(button => button.textContent === 'Remove patient').click()`);
    await check(doctor, `document.querySelector('main').textContent.includes('No patients connected yet.')`, 'doctor removal updates initiating session');
    await check(patient, `!document.querySelector('[aria-label="Add doctor Synthetic Doctor"]').disabled`, 'type 9 restores patient Add Doctor');
    await navigate(doctor, '/doctor/messages'); await selectChat(doctor);
    await check(doctor, `document.querySelector('textarea[name="content"]').disabled`, 'removed conversation stays closed');
    await addDoctor();
    await doctor.evaluate(`document.querySelector('textarea[name="content"]').focus()`);
    await doctor.tab.send('Input.insertText', { text: 'Synthetic reply after reconnection' });
    await check(doctor, `!document.querySelector('main form button[type="submit"]').disabled`, 'reactivated chat permits sending');
    await doctor.evaluate(`document.querySelector('main form button[type="submit"]').click()`);
    await check(doctor, `window.__chatTest.calls.length === 1 && window.__chatTest.calls[0].chatId === 91`, 'send uses the reused dynamic chat ID');
    await navigate(patient, '/patient/messages'); await selectChat(patient);
    await check(patient, `!document.querySelector('textarea[name="content"]').disabled`, 'patient conversation reactivated with same history');
    await navigate(doctor, '/doctor/patients/28');
    await check(doctor, `document.querySelector('main').textContent.includes('Synthetic private details') && document.querySelector('main').textContent.includes('Synthetic private medication') && document.querySelector('main').textContent.includes('101 mg/dL')`, 'connected doctor sees synthetic patient details and medical data');
    active = false;
    await Promise.all([notify('Doctor', 9), notify('Patient', 9)]);
    await check(doctor, `document.querySelector('main').textContent.includes('Unable to load patient details') && !document.querySelector('main').textContent.includes('Synthetic private') && !document.querySelector('main').textContent.includes('101 mg/dL')`, 'type 9 removes medical data from the open details page without reload');
    assert.equal(await doctor.evaluate(`Promise.all([import('/src/api/queryClient.js'), import('/src/auth/session.js')]).then(([{queryClient}, {authSession}]) => ['patientDetails','patientReadings','patientMedications'].every(name => queryClient.getQueryData([name, authSession.getSnapshot().version, 28]) === undefined))`), true, 'revoked medical query caches are empty');
    await navigate(doctor, '/doctor/messages'); await selectChat(doctor);
    for (const role of ['Doctor', 'Patient']) {
      await check(sessions[role], `document.querySelector('textarea[name="content"]').disabled`, `${role}: Admin unlink closes selected conversation`);
    }
    await navigate(doctor, '/doctor/patients');
    await check(doctor, `document.querySelector('main').textContent.includes('No patients connected yet.')`, 'Admin unlink removes patient from My Patients');
    await navigate(patient, '/patient/doctors');
    await check(patient, `document.querySelector('main').textContent.includes('You are not connected to any doctor yet.')`, 'Admin unlink removes doctor from My Doctors');
    await navigate(doctor, '/doctor/messages'); await selectChat(doctor);
    await navigate(patient, '/patient/messages'); await selectChat(patient);
    // Simulate a missed notification while the transport is disconnected.
    active = true;
    for (const role of ['Doctor', 'Patient']) {
      await sessions[role].evaluate('window.__chatTest.disconnect(); window.__chatTest.reconnect()');
      await check(sessions[role], `!document.querySelector('textarea[name="content"]').disabled`, `${role}: transport reconnect recovers missed state`);
      await check(sessions[role], `window.__originalDocument === window.__documentIdentity`, `${role}: no browser reload`);
      await check(sessions[role], `window.__chatTest.starts === 2`, `${role}: one chat and one notification connection`);
    }
    active = undefined;
    await Promise.all([notify('Doctor', 1), notify('Patient', 9)]);
    for (const role of ['Doctor', 'Patient']) {
      await check(sessions[role], `document.querySelector('textarea[name="content"]').disabled`, `${role}: malformed active state never enables sending`);
    }
    await navigate(patient, '/patient/available-doctors');
    await check(patient, `document.querySelector('[aria-label="Add doctor Synthetic Doctor"]')?.disabled && document.querySelector('main').textContent.includes('Unable to check doctor connections.')`, 'malformed connection response blocks duplicate linking');
    for (const role of ['Doctor', 'Patient']) {
      await sessions[role].evaluate(`document.querySelector('button[aria-label="Notifications"]').click()`);
      await check(sessions[role], `document.querySelector('#notification-menu')?.textContent.includes('Synthetic connection update')`, `${role}: notification bell retains stored connection notifications`);
      await check(sessions[role], `document.querySelector('button[aria-label="Notifications"] .MuiBadge-badge')?.textContent === '${notices[role].length}'`, `${role}: unread badge remains synchronized`);
    }
    assert.equal(links, 2);
    assert.deepEqual(errors, []);
    console.log('PASS complete two-session connection/removal/reconnection sequence; synthetic APIs and events only');
  } finally {
    for (const session of Object.values(sessions)) {
      session.tab.close();
      await controller.send('Target.disposeBrowserContext', { browserContextId: session.browserContextId });
    }
  }
}
