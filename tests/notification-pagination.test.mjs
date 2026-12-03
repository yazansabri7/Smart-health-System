import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { QueryClient, QueryClientProvider, InfiniteQueryObserver, QueryObserver } from '@tanstack/react-query';
import useNotifications, { addNotificationToCache, getNotificationTarget } from '../src/hooks/useNotifications.js';
import { mergeNotificationPages, selectNotifications } from '../src/services/notificationPages.js';
import { authSession } from '../src/auth/session.js';
import { api } from '../src/api/client.js';

const cursor = { createdAt: '2026-12-03T10:15:30.1234567Z', id: 152 };
const notice = (id, createdAt = cursor.createdAt, isRead = false) => ({ id, createdAt, isRead, type: 4, title: `Synthetic ${id}`, message: 'Synthetic message', referenceId: 91 });
const page = (items, hasMore = false, nextCursor = null) => ({ items, hasMore, nextCursor });

for (const role of ['Patient', 'Doctor', 'Admin']) {
  test(`${role}: infinite notification query keeps both cursor values exact and isolates accounts`, async () => {
    const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
    authSession.establish(`${encode({ alg: 'HS256' })}.${encode({ role, exp: Math.floor(Date.now()/1000)+600 })}.c2ln`, authSession.getSnapshot().version);
    const version = authSession.getSnapshot().version;
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    const originalGet = api.get;
    const calls = [];
    let query;
    function Probe() { query = useNotifications(true); return null; }
    renderToString(React.createElement(QueryClientProvider, { client }, React.createElement(Probe)));
    let unsubscribe;
    try {
      const otherKey = ['notifications', version + 1];
      client.setQueryData(otherKey, { pages: [page([notice(1)])], pageParams: [null] });
      api.get = async (path, options) => {
        calls.push({ path, params: options.params });
        return { data: { success: true, data: calls.length === 1 ? page([notice(152)], true, cursor) : page([notice(140, '2026-12-01T09:00:00.0000000Z')]) } };
      };
      const observer = new InfiniteQueryObserver(client, client.getQueryCache().find({ queryKey: ['notifications', version] }).options);
      unsubscribe = observer.subscribe(() => {});
      await observer.refetch();
      await observer.fetchNextPage();
      assert.deepEqual(calls, [{ path: '/Notifications', params: { pageSize: 20 } }, { path: '/Notifications', params: { pageSize: 20, cursorCreatedAt: cursor.createdAt, cursorId: 152 } }]);
      const uri = api.getUri({ url: '/Notifications', params: calls[1].params });
      const url = new URL(uri, 'https://example.invalid/api/');
      assert.equal(url.searchParams.get('cursorCreatedAt'), cursor.createdAt);
      assert.equal(url.searchParams.get('cursorId'), '152');
      assert.ok(!url.search.includes('%253A'));
      assert.equal(observer.getCurrentResult().hasNextPage, false);
      assert.deepEqual(observer.getCurrentResult().data.items.map(item => item.id), [152, 140]);
      assert.equal(client.getQueryState(otherKey).isInvalidated, false);
      assert.ok(query, 'existing hook is used');
    } finally { unsubscribe?.(); api.get = originalGet; client.clear(); authSession.logout(); }
  });
}

test('precision ordering, deduplication and updates preserve loaded pages and original cursors', () => {
  const old = { pages: [page([notice(152)], true, cursor), page([notice(140), notice(152)])], pageParams: [null, cursor] };
  const updated = notice(140, '2026-12-03T10:15:30.1234568Z');
  const result = mergeNotificationPages(old, { ...old, liveUpdates: [updated] });
  assert.deepEqual(selectNotifications(result).items.map(item => item.id), [140, 152]);
  assert.equal(result.pages.length, 2);
  assert.equal(result.pages.flatMap(item => item.items).filter(item => item.id === 140).length, 1);
  assert.equal(result.pages[0].nextCursor, cursor);
  assert.equal(result.pageParams[1], cursor);
  assert.equal(old.pages[1].items.length, 2, 'original arrays are untouched');
});

test('an event received during pagination survives the older in-flight result; server read state can later replace it', () => {
  const initial = { pages: [page([notice(152)], true, cursor)], pageParams: [null] };
  const update = { ...notice(140, '2026-12-03T11:00:00.0000001Z'), title: 'Updated conversation notification' };
  const live = mergeNotificationPages(initial, { ...initial, liveUpdates: [update] });
  const completedRequest = { pages: [...initial.pages, page([notice(140, '2026-12-01T09:00:00Z')])], pageParams: [null, cursor] };
  const merged = mergeNotificationPages(live, completedRequest);
  assert.equal(selectNotifications(merged).items[0].title, update.title);
  assert.equal(selectNotifications(merged).items.length, 2);
  const confirmed = mergeNotificationPages(merged, { pages: [page([{ ...update, isRead: true }, notice(152, cursor.createdAt, true)])], pageParams: [null] });
  assert.equal(confirmed.liveUpdates.length, 0);
  assert.ok(selectNotifications(confirmed).items.every(item => item.isRead));
});

test('identical and already-unread updates do not increment global counts; unknown/read-to-unread events reconcile server count', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const key = ['notifications', 7];
  client.setQueryData(key, { pages: [page([notice(152)])], pageParams: [null] });
  let serverCount = 47;
  let countGets = 0;
  client.setQueryData(['unreadCount', 7], serverCount);
  const observer = new QueryObserver(client, { queryKey: ['unreadCount', 7], staleTime: Infinity, queryFn: async () => { countGets++; return serverCount; } });
  const unsubscribe = observer.subscribe(() => {});
  try {
    await addNotificationToCache(client, 7, notice(152), 'Patient');
    await addNotificationToCache(client, 7, { ...notice(152, '2026-12-03T11:00:00.0000001Z'), message: 'New content' }, 'Patient');
    assert.equal(countGets, 0);
    assert.equal(client.getQueryData(['unreadCount', 7]), 47);
    serverCount = 48;
    await addNotificationToCache(client, 7, notice(153, '2026-12-03T11:00:01.0000001Z'), 'Patient');
    assert.equal(client.getQueryData(['unreadCount', 7]), 48, 'authoritative total includes unloaded pages');
    await addNotificationToCache(client, 7, notice(152, '2026-12-03T11:00:02.0000001Z', true), 'Patient');
    serverCount = 49;
    await addNotificationToCache(client, 7, notice(152, '2026-12-03T11:00:03.0000001Z', false), 'Patient');
    assert.equal(client.getQueryData(['unreadCount', 7]), 49);
    const calls = countGets;
    await addNotificationToCache(client, 7, notice(152, '2026-12-03T11:00:03.0000001Z', false), 'Patient');
    assert.equal(countGets, calls);
    assert.equal(selectNotifications(client.getQueryData(key)).items.filter(item => item.id === 152).length, 1);
    assert.equal(getNotificationTarget(notice(152), 'Admin'), null);
    assert.equal(getNotificationTarget({ type: 9 }, 'Admin'), null);
  } finally { unsubscribe(); client.clear(); }
});

test('equal-timestamp read changes reconcile delayed events and legitimate unread transitions with REST', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  let serverRead = true;
  const key = ['notifications', 7];
  client.setQueryData(key, { pages: [page([notice(152, cursor.createdAt, true)])], pageParams: [null] });
  client.setQueryData(['unreadCount', 7], 0);
  const notifications = new QueryObserver(client, { queryKey: key, staleTime: Infinity, structuralSharing: mergeNotificationPages,
    select: selectNotifications, queryFn: async () => ({ pages: [page([notice(152, cursor.createdAt, serverRead)])], pageParams: [null] }) });
  const counts = new QueryObserver(client, { queryKey: ['unreadCount', 7], staleTime: Infinity, queryFn: async () => serverRead ? 0 : 1 });
  const unsubscribe = notifications.subscribe(() => {}), unsubscribeCounts = counts.subscribe(() => {});
  try {
    await addNotificationToCache(client, 7, notice(152), 'Patient');
    assert.equal(notifications.getCurrentResult().data.items[0].isRead, true, 'a delayed duplicate cannot undo a confirmed read');
    assert.equal(client.getQueryData(['unreadCount', 7]), 0);
    serverRead = false;
    await addNotificationToCache(client, 7, notice(152), 'Patient');
    assert.equal(notifications.getCurrentResult().data.items[0].isRead, false);
    assert.equal(client.getQueryData(['unreadCount', 7]), 1);
  } finally { unsubscribe(); unsubscribeCounts(); client.clear(); }
});
