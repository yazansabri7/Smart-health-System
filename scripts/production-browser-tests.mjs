import assert from 'node:assert/strict';

// Tests built chunks through Vite preview. HTTP APIs are synthetic and hubs blocked.
export async function runProductionBrowserTests({ evaluate, navigate, login, check, send, getRequests, setChunkFailure }) {
  await navigate('/login');
  await check(`!!document.querySelector('input[name="email"]')`, 'production login renders');
  assert.equal(getRequests().some(request => request.path.startsWith('/api/')), false, 'public login does not fetch protected data');
  assert.equal(getRequests().some(request => /\/(?:PatientDashboard|DoctorDashboard|AdminUsers|signalrService|StatCard)-/.test(request.path)), false, 'protected layouts, SignalR and charts are absent from initial route downloads');
  console.log('PASS production login defers protected chunks and API requests');
  for (const path of ['/patient/readings', '/doctor/patients', '/admin/users']) {
    await navigate(path);
    await check(`location.pathname === '/login' && !document.querySelector('nav')`, 'production direct URL requires authentication');
    assert.equal(getRequests().some(request => request.path.startsWith('/api/')), false, 'guarded lazy routes never fetch protected data before authentication');
  }
  const routes = {
    Patient: ['/patient/readings', '/patient/medications', '/patient/available-doctors', '/patient/profile', '/patient/messages'],
    Doctor: ['/doctor/patients', '/doctor/patients/28', '/doctor/profile', '/doctor/messages'],
    Admin: ['/admin/users', '/admin/doctors', '/admin/doctors/new', '/admin/audit-logs', '/admin/profile'],
  };
  for (const [role, pages] of Object.entries(routes)) {
    await login(role);
    if (role === 'Patient') {
      setChunkFailure(true);
      await navigate('/patient/medications');
      await check(`document.querySelector('h1')?.textContent === 'Unable to load this page' && !document.body.textContent.includes('/assets/')`, 'failed production chunk has a safe recovery screen');
      setChunkFailure(false);
      await evaluate(`[...document.querySelectorAll('button')].find(button => button.textContent === 'Reload page').click()`);
      await check(`location.pathname === '/patient/medications' && !!document.querySelector('main h2')`, 'production chunk recovery preserves the authenticated route');
    }
    for (const path of pages) {
      await navigate(path);
      await check(`location.pathname === ${JSON.stringify(path)} && !!document.querySelector('nav') && !!document.querySelector('main h2')`, `${role}: production direct lazy route ${path}`);
    }
    await evaluate(`document.querySelector('[aria-label="Switch to dark mode"]')?.click()`);
    await send('Page.reload');
    await check(`!!document.querySelector('[aria-label="Switch to light mode"]') && !!document.querySelector('main h2')`, `${role}: refresh restores theme, authentication and lazy route`);
    const other = role === 'Admin' ? '/doctor/patients' : '/admin/users';
    const beforeDeniedRoute = getRequests().length;
    await navigate(other);
    await check(`location.pathname === '/unauthorized' && !document.querySelector('nav')`, `${role}: production lazy route cannot bypass role isolation`);
    assert.equal(getRequests().slice(beforeDeniedRoute).some(request => request.path.startsWith(role === 'Admin' ? '/api/Doctor/' : '/api/Admin/')), false, 'wrong-role lazy routes never fetch another role data');
  }
  console.log('PASS built chunks, failure/reload recovery, direct routes, refresh and role isolation; mocked APIs only');
}
