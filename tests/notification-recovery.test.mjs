import test from 'node:test';
import assert from 'node:assert/strict';
import { createSessionStore } from '../src/auth/session.js';
import { createNotificationService } from '../src/services/signalrService.js';

const flush = () => new Promise(resolve => setImmediate(resolve));
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const token = `${encode({ alg: 'HS256' })}.${encode({ role: 'Doctor', exp: Math.floor(Date.now() / 1000) + 600 })}.c2ln`;

function harness(failures = 0) {
  const store = createSessionStore();
  store.establish(token, store.beginLogin());
  const timers = new Map();
  const delays = [];
  const connections = [];
  let nextTimer = 0;
  const service = createNotificationService({
    store,
    scheduleRetry(callback, delay) { const id = ++nextTimer; delays.push(delay); timers.set(id, callback); return id; },
    cancelRetry(id) { timers.delete(id); },
    createConnection(accessTokenFactory) {
      const connection = {
        state: 'Disconnected', starts: 0, stops: 0, handlers: new Map(),
        on(event, callback) { this.handlers.set(event, callback); },
        off(event) { this.handlers.delete(event); },
        onreconnected(callback) { this.reconnected = callback; },
        async start() {
          this.starts++;
          assert.equal(this.handlers.size, 2, 'listeners precede every connection attempt');
          assert.equal(accessTokenFactory(), token);
          if (this.starts <= failures) throw new Error('Synthetic initial connection failure');
          this.state = 'Connected';
        },
        async stop() { this.stops++; this.state = 'Disconnected'; },
      };
      connections.push(connection);
      return connection;
    },
  });
  async function retry() {
    assert.equal(timers.size, 1, 'only one retry may be pending');
    const [id, callback] = timers.entries().next().value;
    timers.delete(id); callback(); await flush();
  }
  return { store, service, timers, delays, connections, retry };
}

test('notification startup retries on the same connection and synchronizes once after recovery', async () => {
  const h = harness(2);
  let recoveries = 0;
  const release = h.service.acquire({ onReconnected() { recoveries++; } });
  const releaseSecond = h.service.acquire({});
  try {
    await flush();
    assert.equal(h.connections.length, 1);
    assert.equal(h.connections[0].starts, 1);
    await h.retry(); await h.retry();
    assert.equal(h.connections[0].starts, 3);
    assert.deepEqual(h.delays, [1000, 3000]);
    assert.equal(h.timers.size, 0);
    assert.equal(recoveries, 1);
    h.connections[0].reconnected();
    assert.equal(recoveries, 2, 'normal transport reconnection remains supported');
  } finally { release(); releaseSecond(); await flush(); h.store.logout(); }
  assert.equal(h.connections[0].stops, 1);
});

test('notification startup stops after three retries without polling or duplicate connections', async () => {
  const h = harness(Infinity);
  const release = h.service.acquire({});
  try {
    await flush();
    await h.retry(); await h.retry(); await h.retry();
    assert.deepEqual(h.delays, [1000, 3000, 5000]);
    assert.equal(h.connections[0].starts, 4);
    assert.equal(h.connections.length, 1);
    assert.equal(h.timers.size, 0);
    await flush();
    assert.equal(h.connections[0].starts, 4);
  } finally { release(); await flush(); h.store.logout(); }
});

for (const action of ['logout', 'unmount']) {
  test(`${action} cancels notification startup retry and rejects obsolete timer callbacks`, async () => {
    const h = harness(Infinity);
    const release = h.service.acquire({});
    await flush();
    const oldCallback = [...h.timers.values()][0];
    if (action === 'logout') h.store.logout(); else release();
    await flush();
    assert.equal(h.timers.size, 0);
    oldCallback(); await flush();
    assert.equal(h.connections[0].starts, 1);
    assert.equal(h.connections[0].handlers.size, 0);
    release(); h.store.logout();
  });
}

test('account switching cancels old retries and ignores previous-session events and recovery callbacks', async () => {
  const h = harness(1);
  let notices = 0;
  let recoveries = 0;
  const release = h.service.acquire({ onNotification() { notices++; }, onReconnected() { recoveries++; } });
  try {
    await flush();
    const old = h.connections[0];
    const receive = old.handlers.get('ReceiveNotification');
    const retry = [...h.timers.values()][0];
    h.store.establish(token, h.store.beginLogin());
    await flush();
    assert.equal(h.connections.length, 2);
    assert.equal(old.stops, 1);
    retry(); old.reconnected(); receive({ id: 1, title: 'Old session' });
    await flush();
    assert.equal(old.starts, 1);
    assert.equal(notices, 0);
    assert.equal(recoveries, 0);
    await h.retry();
    assert.equal(h.connections[1].starts, 2);
    assert.equal(recoveries, 1);
  } finally { release(); await flush(); h.store.logout(); }
});

test('a new account waits for obsolete startup cleanup instead of negotiating concurrently', async () => {
  const h = harness();
  const release = h.service.acquire({});
  let finish;
  const pending = new Promise(resolve => { finish = resolve; });
  const old = h.connections[0];
  old.start = async () => { old.starts++; await pending; throw new Error('Synthetic canceled negotiation'); };
  try {
    await flush();
    assert.equal(old.starts, 1);
    h.store.establish(token, h.store.beginLogin());
    await flush();
    assert.equal(old.stops, 1);
    assert.equal(old.handlers.size, 0);
    assert.equal(h.connections[1].starts, 0);
    finish(); await flush();
    assert.equal(h.connections[1].starts, 1);
    assert.equal(h.connections[1].state, 'Connected');
    assert.equal(h.timers.size, 0, 'obsolete startup cannot schedule another retry');
  } finally { finish(); release(); await flush(); h.store.logout(); }
});
