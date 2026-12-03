import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import useAddDoctor from '../src/hooks/useAddDoctor.js';
import useBlockUser from '../src/hooks/useBlockUser.js';
import useUnblockUser from '../src/hooks/useUnblockUser.js';
import useDeleteUser from '../src/hooks/useDeleteUser.js';
import useRestoreUser from '../src/hooks/useRestoreUser.js';
import { api } from '../src/api/client.js';
import { authSession } from '../src/auth/session.js';
import { chatKeys } from '../src/api/chat.js';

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
