import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import useUploadProfilePicture from '../src/hooks/useUploadProfilePicture.js';
import useRemoveProfilePicture from '../src/hooks/useRemoveProfilePicture.js';
import { api } from '../src/api/client.js';
import { authSession } from '../src/auth/session.js';

for (const role of ['Admin', 'Patient', 'Doctor']) {
  test(`${role} picture mutations invalidate only the current profile; failures preserve it`, async () => {
    const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
    authSession.establish(`${encode({ alg: 'HS256' })}.${encode({ role, exp: Math.floor(Date.now() / 1000) + 600 })}.c2ln`, authSession.getSnapshot().version);
    const version = authSession.getSnapshot().version;
    const key = [`${role.toLowerCase()}Profile`, version];
    const otherKey = [key[0], version + 1];
    const client = new QueryClient({ defaultOptions: { mutations: { gcTime: 0 } } });
    const original = { post: api.post, delete: api.delete };
    let upload, remove;
    function Probe() {
      upload = useUploadProfilePicture(role);
      remove = useRemoveProfilePicture(role);
      return null;
    }
    renderToString(React.createElement(QueryClientProvider, { client }, React.createElement(Probe)));
    try {
      for (const request of [upload, remove]) {
        const profile = { profilePicture: 'synthetic-existing-image' };
        client.setQueryData(key, profile);
        client.setQueryData(otherKey, profile);
        api.post = api.delete = async () => ({ data: { success: true } });
        await request.mutateAsync(new Blob(['synthetic image']));
        assert.equal(client.getQueryState(key).isInvalidated, true);
        assert.equal(client.getQueryState(otherKey).isInvalidated, false);
        client.setQueryData(key, profile);
        api.post = api.delete = async () => ({ data: { success: false, message: 'Synthetic failure' } });
        await assert.rejects(request.mutateAsync(new Blob(['synthetic image'])), /Synthetic failure/);
        assert.equal(client.getQueryState(key).isInvalidated, false);
        assert.deepEqual(client.getQueryData(key), profile);
      }
    } finally {
      api.post = original.post;
      api.delete = original.delete;
      client.clear();
      authSession.logout();
    }
  });
}
