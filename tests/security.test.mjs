import test from 'node:test';
import assert from 'node:assert/strict';
import { AxiosError } from 'axios';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { QueryClientProvider } from '@tanstack/react-query';
import { createApiClient } from '../src/api/client.js';
import { authSession, createSessionStore } from '../src/auth/session.js';
import useAdminUsers from '../src/hooks/useAdminUsers.js';
import useAdminAuditLogs from '../src/hooks/useAdminAuditLogs.js';
import { signIn } from '../src/auth/login.js';
import { resetPatientMedicalQueries } from '../src/services/patientAccess.js';
import { addNotificationToCache } from '../src/hooks/useNotifications.js';
import { chatKeys } from '../src/api/chat.js';

const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const expiresAt = Math.floor(Date.now() / 1000) + 600;
const token = id => `${encode({ alg: 'HS256' })}.${encode({ role: 'Doctor', sub: id, exp: expiresAt })}.c2ln`;
function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}
const response = (config, data = {}) => ({ status: 200, config, data });
function unauthorized(config) {
  return new AxiosError('Synthetic unauthorized', 'ERR_BAD_REQUEST', config, null, { status: 401, config, data: {} });
}

for (const status of [200, 400, 500]) {
  test(`${status}: unknown login failures never display synthetic credentials, SQL, stack traces or HTML`, async () => {
    const store = createSessionStore();
    const message = 'SqlException: password=synthetic-only; Authorization: Bearer synthetic-only <script>throw 1</script> at Server.Login()';
    const client = { async post() {
      const data = { success: false, message };
      if (status !== 200) throw { response: { status, data } };
      return { data };
    } };
    await assert.rejects(signIn({}, client, store), error => error.message === 'Login failed. Please try again.');
    assert.equal(store.getSnapshot().session, null);
  });
}

test('an API request captures the initiating account synchronously and rejects its late success after logout', async () => {
  const store = createSessionStore();
  const first = token('first');
  store.establish(first, store.beginLogin());
  const api = createApiClient('https://example.invalid/api', store);
  const pending = deferred();
  let sent;
  api.defaults.adapter = config => { sent = config; return pending.promise.then(() => response(config, { private: true })); };
  const request = api.post('/Medications/my', { name: 'Synthetic' });
  assert.equal(sent.headers.get('Authorization'), `Bearer ${first}`);
  store.logout();
  store.establish(token('second'), store.beginLogin());
  const rejection = assert.rejects(request, error => error.code === 'cancelled');
  pending.resolve();
  await rejection;
  assert.equal(store.getSnapshot().session.token, token('second'));
  store.logout();
});

test('switching accounts as refresh completes never replays an old mutation using the new account', async () => {
  const store = createSessionStore();
  store.establish(token('first'), store.beginLogin(), 'synthetic-refresh');
  const api = createApiClient('https://example.invalid/api', store);
  const refreshStarted = deferred();
  const finishRefresh = deferred();
  let writes = 0;
  api.defaults.adapter = async config => {
    if (config.url === '/Account/RefreshToken') {
      refreshStarted.resolve();
      await finishRefresh.promise;
      return response(config, { success: true, token: token('renewed'), refreshToken: 'synthetic-renewed' });
    }
    writes++;
    throw unauthorized(config);
  };
  const request = api.patch('/Readings/my/42', { systolic: 120, diastolic: 80 });
  const rejection = assert.rejects(request);
  await refreshStarted.promise;
  store.logout();
  store.establish(token('second'), store.beginLogin(), 'second-refresh');
  finishRefresh.resolve();
  await rejection;
  assert.equal(writes, 1);
  assert.equal(store.getSnapshot().session.token, token('second'));
  store.logout();
});

test('a new account refreshes independently while the previous account refresh remains in flight', async () => {
  const store = createSessionStore();
  store.establish(token('first'), store.beginLogin(), 'first-refresh');
  const api = createApiClient('https://example.invalid/api', store);
  const oldStarted = deferred();
  const finishOld = deferred();
  let refreshes = 0;
  api.defaults.adapter = async config => {
    if (config.url === '/Account/RefreshToken') {
      refreshes++;
      const old = JSON.parse(config.data).refreshToken === 'first-refresh';
      if (old) { oldStarted.resolve(); await finishOld.promise; }
      return response(config, { success: true, token: token(old ? 'old-renewed' : 'second-renewed'), refreshToken: 'synthetic-renewed' });
    }
    if (config.headers.get('Authorization') === `Bearer ${token('second-renewed')}`) return response(config);
    throw unauthorized(config);
  };
  const old = api.get('/Doctor/Doctor/profile');
  const oldRejected = assert.rejects(old);
  await oldStarted.promise;
  store.establish(token('second'), store.beginLogin(), 'second-refresh');
  assert.equal((await api.get('/Doctor/Doctor/profile')).status, 200);
  assert.equal(refreshes, 2);
  finishOld.resolve();
  await oldRejected;
  assert.equal(store.getSnapshot().session.token, token('second-renewed'));
  store.logout();
});

test('account switching during refreshed-token publication prevents a mutation replay', async () => {
  const store = createSessionStore();
  store.establish(token('first'), store.beginLogin(), 'first-refresh');
  const api = createApiClient('https://example.invalid/api', store);
  let writes = 0;
  const unsubscribe = store.subscribe(() => {
    if (store.getSnapshot().session?.token === token('renewed')) {
      store.establish(token('second'), store.beginLogin());
    }
  });
  api.defaults.adapter = async config => {
    if (config.url === '/Account/RefreshToken') {
      return response(config, { success: true, token: token('renewed'), refreshToken: 'renewed-refresh' });
    }
    writes++;
    throw unauthorized(config);
  };
  try {
    await assert.rejects(api.patch('/Readings/my/42', { glucoseLevel: 100 }), error => error.code === 'cancelled');
    assert.equal(writes, 1);
    assert.equal(store.getSnapshot().session.token, token('second'));
  } finally { unsubscribe(); store.logout(); }
});

test('an old request config cannot be dispatched with the next account bearer token', async () => {
  const store = createSessionStore();
  store.establish(token('first'), store.beginLogin());
  const sessionVersion = store.getSnapshot().version;
  const api = createApiClient('https://example.invalid/api', store);
  store.establish(token('second'), store.beginLogin());
  let calls = 0;
  api.defaults.adapter = async config => { calls++; return response(config); };
  try {
    await assert.rejects(api.patch('/Readings/my/42', { glucoseLevel: 100 }, { sessionVersion }), error => error.code === 'cancelled');
    assert.equal(calls, 0);
  } finally { store.logout(); }
});

test('a retried unauthorized request is bounded and clears the invalid session', async () => {
  const store = createSessionStore();
  store.establish(token('first'), store.beginLogin(), 'first-refresh');
  const api = createApiClient('https://example.invalid/api', store);
  let refreshes = 0;
  let requests = 0;
  api.defaults.adapter = async config => {
    if (config.url === '/Account/RefreshToken') {
      refreshes++;
      return response(config, { success: true, token: token('renewed'), refreshToken: 'renewed-refresh' });
    }
    requests++;
    throw unauthorized(config);
  };
  await assert.rejects(api.get('/Doctor/Doctor/profile'));
  assert.equal(refreshes, 1);
  assert.equal(requests, 2);
  assert.equal(store.getSnapshot().session, null);
});

test('revoking access clears active medical observers immediately and discards their older in-flight results', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const queryKey = ['patientDetails', 7, 28];
  const old = deferred();
  let calls = 0;
  client.setQueryData(queryKey, { fullName: 'Synthetic private patient' });
  const observer = new QueryObserver(client, { queryKey, queryFn: async () => {
    calls++;
    if (calls === 1) return old.promise;
    throw new Error('Patient is no longer assigned.');
  } });
  const unsubscribe = observer.subscribe(() => {});
  try {
    const reset = resetPatientMedicalQueries(client, 7, 28);
    assert.equal(observer.getCurrentResult().data, undefined);
    assert.equal(client.getQueryData(queryKey), undefined);
    old.resolve({ fullName: 'Stale private patient' });
    await reset;
    assert.equal(observer.getCurrentResult().isError, true);
    assert.equal(client.getQueryData(queryKey), undefined);
    assert.equal(calls, 2);
  } finally { unsubscribe(); client.clear(); }
});

for (const knownChat of [true, false]) {
  test(`type 9 clears revoked patient data with ${knownChat ? 'a known chat ID' : 'no chat mapping'}, scoped to the account`, async () => {
    const client = new QueryClient();
    const names = ['patientDetails', 'patientReadings', 'patientMedications'];
    if (knownChat) client.setQueryData(chatKeys.chats(7, 'Doctor'), [{ id: 91, patientId: 28 }]);
    for (const name of names) {
      client.setQueryData([name, 7, 28], ['synthetic private data']);
      client.setQueryData([name, 7, 29], ['other patient']);
      client.setQueryData([name, 8, 28], ['other account']);
    }
    try {
      await addNotificationToCache(client, 7, { id: 900, type: 9, referenceId: '91', isRead: false }, 'Doctor');
      for (const name of names) {
        assert.equal(client.getQueryData([name, 7, 28]), undefined);
        assert.deepEqual(client.getQueryData([name, 8, 28]), ['other account']);
        assert.deepEqual(client.getQueryData([name, 7, 29]), knownChat ? ['other patient'] : undefined);
      }
    } finally { client.clear(); }
  });
}

for (const [name, useList] of [['adminUsers', useAdminUsers], ['adminAuditLogs', useAdminAuditLogs]]) {
  test(`${name}: filter placeholders preserve same-account data but never a previous account`, () => {
    const client = new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } });
    const adminToken = `${encode({ alg: 'HS256' })}.${encode({ role: 'Admin', exp: expiresAt })}.c2ln`;
    let placeholderData;
    function Probe() { useList({ page: 1 }); return null; }
    function readPlaceholder() {
      renderToString(React.createElement(QueryClientProvider, { client }, React.createElement(Probe)));
      placeholderData = client.getQueryCache().find({ queryKey: [name, authSession.getSnapshot().version, { page: 1 }], exact: true }).options.placeholderData;
    }
    authSession.establish(adminToken, authSession.beginLogin());
    const version = authSession.getSnapshot().version;
    readPlaceholder();
    const queryKey = [name, version, { page: 1 }];
    const original = { items: ['synthetic first-account data'] };
    client.setQueryData(queryKey, original);
    const queryFn = () => new Promise(() => {});
    const observer = new QueryObserver(client, { queryKey, queryFn, placeholderData, staleTime: Infinity });
    const unsubscribe = observer.subscribe(() => {});
    try {
      observer.setOptions({ queryKey: [name, version, { page: 2 }], queryFn, placeholderData });
      assert.deepEqual(observer.getCurrentResult().data, original);
      assert.equal(observer.getCurrentResult().isPlaceholderData, true);
      client.clear();
      authSession.establish(adminToken, authSession.beginLogin());
      readPlaceholder();
      observer.setOptions({ queryKey: [name, authSession.getSnapshot().version, { page: 2 }], queryFn, placeholderData });
      assert.equal(observer.getCurrentResult().data, undefined);
      assert.equal(observer.getCurrentResult().isPlaceholderData, false);
    } finally { unsubscribe(); client.clear(); authSession.logout(); }
  });
}
