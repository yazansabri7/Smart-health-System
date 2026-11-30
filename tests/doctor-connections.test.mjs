import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import useAddDoctor from '../src/hooks/useAddDoctor.js';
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
