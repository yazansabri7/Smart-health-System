import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { QueryClient, QueryClientProvider, QueryObserver } from '@tanstack/react-query';
import { addNotificationToCache } from '../src/hooks/useNotifications.js';
import useRemovePatient from '../src/hooks/useRemovePatient.js';
import useRemoveDoctor from '../src/hooks/useRemoveDoctor.js';
import useAddDoctor from '../src/hooks/useAddDoctor.js';
import useBlockUser from '../src/hooks/useBlockUser.js';
import useUnblockUser from '../src/hooks/useUnblockUser.js';
import useDeleteUser from '../src/hooks/useDeleteUser.js';
import useRestoreUser from '../src/hooks/useRestoreUser.js';
import { api } from '../src/api/client.js';
import { authSession } from '../src/auth/session.js';
import { chatKeys } from '../src/api/chat.js';

test('confirmed new-patient notification refreshes doctor lists and reactivates the cached conversation from REST', async () => {
  const doctor = new QueryClient({ defaultOptions: { queries: { gcTime: 0, retry: false, staleTime: Infinity } } });
  const patient = new QueryClient();
  const version = 7;
  const chat = { id: 91, doctorId: 17, patientId: 28, isActive: false, fullName: 'Synthetic patient' };
  const keys = [['myPatients', version], chatKeys.chats(version, 'Doctor'), ['doctorProfile', version]];
  const before = [[], [chat], { activePatientsCount: 0 }];
  const after = [[{ patientId: 28, fullName: 'Synthetic patient' }], [{ ...chat, isActive: true }], { activePatientsCount: 1 }];
  const historyKey = chatKeys.messages(version, chat.id, 'Doctor');
  doctor.setQueryData(historyKey, [{ id: 42, content: 'Synthetic history' }]);
  const otherKey = ['myPatients', version + 1];
  doctor.setQueryData(otherKey, []);
  patient.setQueryData(chatKeys.chats(version, 'Patient'), [{ ...chat, isActive: true }]);
  let requests = 0;
  const subscriptions = keys.map((queryKey, index) => {
    doctor.setQueryData(queryKey, before[index]);
    return new QueryObserver(doctor, { queryKey, queryFn: async () => { requests++; return after[index]; } }).subscribe(() => {});
  });
  try {
    await addNotificationToCache(doctor, version, { id: 55, type: 1, referenceId: null, title: 'New Patient Connected', isRead: false }, 'Doctor');
    assert.equal(requests, 3);
    keys.forEach((key, index) => assert.deepEqual(doctor.getQueryData(key), after[index]));
    assert.equal(doctor.getQueryState(otherKey).isInvalidated, false);
    assert.equal(patient.getQueryState(chatKeys.chats(version, 'Patient')).isInvalidated, false);
    assert.deepEqual(doctor.getQueryData(historyKey), [{ id: 42, content: 'Synthetic history' }]);
    await addNotificationToCache(doctor, version, { id: 56, type: 3, title: 'Medication added' }, 'Doctor');
    await addNotificationToCache(patient, version, { id: 57, type: 1, title: 'Synthetic notification' }, 'Patient');
    assert.equal(requests, 3, 'unrelated notification types and roles do not refetch doctor data');
  } finally {
    subscriptions.forEach(unsubscribe => unsubscribe());
    doctor.clear(); patient.clear();
  }
});

for (const role of ['Patient', 'Doctor']) {
  test(`${role}: type 9 refreshes only connection queries and preserves history and notification metadata`, async () => {
    const client = new QueryClient({ defaultOptions: { queries: { gcTime: 0, staleTime: Infinity, retry: false } } });
    const version = 12;
    const keys = [chatKeys.chats(version, role), ...(role === 'Doctor'
      ? [['myPatients', version], ['doctorProfile', version]] : [['availableDoctors', version]])];
    const before = [{ id: 91, doctorId: 17, patientId: 28, isActive: true }];
    const after = [{ ...before[0], isActive: false }];
    let requests = 0;
    const subscriptions = keys.map((queryKey, index) => {
      client.setQueryData(queryKey, index === 0 ? before : []);
      return new QueryObserver(client, { queryKey, queryFn: async () => { requests++; return index === 0 ? after : []; } }).subscribe(() => {});
    });
    const historyKey = chatKeys.messages(version, 91, role);
    client.setQueryData(historyKey, [{ id: 42, content: 'Preserved synthetic history' }]);
    client.setQueryData(['notifications', version], { pages: [{ items: [], hasMore: true, nextCursor: { createdAt: '2026-12-03T10:00:00.1234567Z', id: 1 } }], pageParams: [null] });
    client.setQueryData(['unreadCount', version], 2);
    client.setQueryData(chatKeys.chats(version + 1, role), before);
    try {
      const notice = { id: 152, type: 9, referenceId: '91', title: 'Patient Unlinked', isRead: false };
      await addNotificationToCache(client, version, notice, role);
      assert.equal(requests, keys.length);
      assert.deepEqual(client.getQueryData(keys[0]), after);
      assert.equal(client.getQueryState(chatKeys.chats(version + 1, role)).isInvalidated, false);
      assert.deepEqual(client.getQueryData(historyKey), [{ id: 42, content: 'Preserved synthetic history' }]);
      assert.deepEqual(client.getQueryData(['notifications', version]).pages[0].items, [notice]);
      assert.equal(client.getQueryData(['notifications', version]).pages[0].hasMore, true);
      assert.equal(client.getQueryData(['unreadCount', version]), 2);
      assert.equal(client.getQueryState(['unreadCount', version]).isInvalidated, true);
    } finally {
      subscriptions.forEach(unsubscribe => unsubscribe()); client.clear();
    }
  });
}

test('connection notification during initial chat fetch cancels the older response before refreshing', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: 0, retry: false } } });
  const key = chatKeys.chats(7, 'Doctor');
  let finishOld;
  let calls = 0;
  const observer = new QueryObserver(client, { queryKey: key, queryFn: () => {
    calls++;
    if (calls === 1) return new Promise(resolve => { finishOld = resolve; });
    return [{ id: 91, isActive: false }];
  } });
  const unsubscribe = observer.subscribe(() => {});
  try {
    await addNotificationToCache(client, 7, { id: 153, type: 9, referenceId: 91, title: 'Patient Unlinked' }, 'Doctor');
    assert.equal(calls, 2);
    finishOld([{ id: 91, isActive: true }]);
    await Promise.resolve();
    assert.deepEqual(client.getQueryData(key), [{ id: 91, isActive: false }]);
  } finally { unsubscribe(); client.clear(); }
});

test('doctor removal invalidates current patient list, conversations, and capacity only after success', async () => {
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  authSession.establish(`${encode({ alg: 'HS256' })}.${encode({ role: 'Doctor', exp: Math.floor(Date.now()/1000)+600 })}.c2ln`, authSession.getSnapshot().version);
  const version = authSession.getSnapshot().version;
  const client = new QueryClient({ defaultOptions: { mutations: { gcTime: 0 } } });
  const keys = [['myPatients', version], chatKeys.chats(version, 'Doctor'), ['doctorProfile', version]];
  const originalDelete = api.delete;
  let mutation;
  function Probe() { mutation = useRemovePatient(); return null; }
  renderToString(React.createElement(QueryClientProvider, { client }, React.createElement(Probe)));
  try {
    keys.forEach(key => client.setQueryData(key, []));
    const medicalKeys = ['patientDetails', 'patientReadings', 'patientMedications'].map(name => [name, version, 28]);
    medicalKeys.forEach(key => client.setQueryData(key, ['synthetic private data']));
    api.delete = async url => { assert.equal(url, '/Doctor/Doctor/MyPatients/28'); return { data: { success: true } }; };
    await mutation.mutateAsync(28);
    keys.forEach(key => assert.equal(client.getQueryState(key).isInvalidated, true));
    medicalKeys.forEach(key => assert.equal(client.getQueryData(key), undefined));
    keys.forEach(key => client.setQueryData(key, []));
    medicalKeys.forEach(key => client.setQueryData(key, ['still assigned after failed removal']));
    api.delete = async () => { throw new Error('Synthetic failure'); };
    await assert.rejects(mutation.mutateAsync(28));
    keys.forEach(key => assert.equal(client.getQueryState(key).isInvalidated, false));
    medicalKeys.forEach(key => assert.deepEqual(client.getQueryData(key), ['still assigned after failed removal']));
  } finally {
    api.delete = originalDelete; client.clear(); authSession.logout();
  }
});

test('patient removal refreshes its own chats and directory without waiting for a notification', async () => {
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  authSession.establish(`${encode({ alg: 'HS256' })}.${encode({ role: 'Patient', exp: Math.floor(Date.now()/1000)+600 })}.c2ln`, authSession.getSnapshot().version);
  const version = authSession.getSnapshot().version;
  const client = new QueryClient({ defaultOptions: { mutations: { gcTime: 0 } } });
  const keys = [chatKeys.chats(version, 'Patient'), ['availableDoctors', version]];
  const originalDelete = api.delete;
  let mutation;
  function Probe() { mutation = useRemoveDoctor(); return null; }
  renderToString(React.createElement(QueryClientProvider, { client }, React.createElement(Probe)));
  try {
    keys.forEach(key => client.setQueryData(key, []));
    api.delete = async url => { assert.equal(url, '/Patient/DoctorPatient/17'); return { data: { success: true } }; };
    await mutation.mutateAsync(17);
    keys.forEach(key => assert.equal(client.getQueryState(key).isInvalidated, true));
  } finally {
    api.delete = originalDelete; client.clear(); authSession.logout();
  }
});

test('doctor linking refreshes existing account-scoped conversations and directory; exact duplicate error resynchronizes', async () => {
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const token = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ role: 'Patient', exp: Math.floor(Date.now()/1000)+600 })}.c2ln`;
  authSession.establish(token, authSession.getSnapshot().version);
  const version = authSession.getSnapshot().version;
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false, gcTime: 0 } } });
  const calls = [];
  const originalPost = api.post;
  let mutation;
  function Probe() { mutation = useAddDoctor(); return null; }
  const keys = [['availableDoctors', version], chatKeys.chats(version, 'Patient')];
  for (const key of keys) client.setQueryData(key, []);
  const otherKey = chatKeys.chats(version + 1, 'Patient');
  client.setQueryData(otherKey, []);
  renderToString(React.createElement(QueryClientProvider, { client }, React.createElement(Probe)));
  try {
    api.post = async (...args) => { calls.push(args); return { data: { success: true } }; };
    await mutation.mutateAsync(8702);
    assert.deepEqual(calls, [['/Patient/DoctorPatient/8702']]);
    for (const key of keys) assert.equal(client.getQueryState(key).isInvalidated, true);
    assert.equal(client.getQueryState(otherKey).isInvalidated, false);
    for (const key of keys) client.setQueryData(key, []);
    api.post = async () => { throw { response: { data: { message: 'Doctor and Patient are already connected.' } } }; };
    await assert.rejects(mutation.mutateAsync(4301));
    assert.equal(client.getQueryState(keys[1]).isInvalidated, true);
    assert.equal(client.getQueryState(keys[0]).isInvalidated, false);
    client.setQueryData(keys[1], []);
    api.post = async () => { throw new Error('Unrelated failure'); };
    await assert.rejects(mutation.mutateAsync(4301));
    assert.equal(client.getQueryState(keys[1]).isInvalidated, false);
  } finally {
    api.post = originalPost;
    client.clear();
    authSession.logout();
  }
});

test('admin user actions use the string (GUID) userId in the URL', async () => {
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const token = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ role: 'Admin', exp: Math.floor(Date.now()/1000)+600 })}.c2ln`;
  authSession.establish(token, authSession.getSnapshot().version);
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false, gcTime: 0 } } });
  const userId = '3f2a9c1e-8b4d-4e2a-9c1d-5a6b7c8d9e0f';
  const calls = [];
  const original = { post: api.post, delete: api.delete };
  let block, unblock, deleteUser, restore;
  function Probe() {
    block = useBlockUser();
    unblock = useUnblockUser();
    deleteUser = useDeleteUser();
    restore = useRestoreUser();
    return null;
  }
  renderToString(React.createElement(QueryClientProvider, { client }, React.createElement(Probe)));
  try {
    api.post = async (...args) => { calls.push(['post', ...args]); return { data: { success: true, message: 'ok' } }; };
    api.delete = async (...args) => { calls.push(['delete', ...args]); return { data: { success: true, message: 'ok' } }; };
    await block.mutateAsync({ userId, reason: 'Spam account' });
    await unblock.mutateAsync(userId);
    await deleteUser.mutateAsync({ userId, reason: 'Requested by user' });
    await restore.mutateAsync(userId);
    assert.deepEqual(calls, [
      ['post', `/Admin/Admin/users/${userId}/block`, { reason: 'Spam account' }],
      ['post', `/Admin/Admin/users/${userId}/unblock`],
      ['delete', `/Admin/Admin/users/${userId}`, { data: { reason: 'Requested by user' } }],
      ['post', `/Admin/Admin/users/${userId}/restore`],
    ]);
    // An empty or numeric id is rejected and no request is sent.
    calls.length = 0;
    await assert.rejects(block.mutateAsync({ userId: '', reason: 'Spam account' }), /identify/);
    await assert.rejects(block.mutateAsync({ userId: 5, reason: 'Spam account' }), /identify/);
    assert.equal(calls.length, 0);
  } finally {
    api.post = original.post;
    api.delete = original.delete;
    client.clear();
    authSession.logout();
  }
});
