import * as signalR from '@microsoft/signalr';
import { authSession } from '../auth/session.js';
import { isChatMessage } from './chatMessages.js';

// VITE_BASE_URL ends with "/api"; the hubs are on the same host at "/hubs/...".
function buildHubUrl(apiUrl, path) {
  if (!/^https?:\/\//.test(apiUrl)) return path;
  return new URL(path, apiUrl).href;
}

export function buildChatHubUrl(apiUrl) {
  return buildHubUrl(apiUrl, '/hubs/chat');
}

export function buildNotificationHubUrl(apiUrl) {
  return buildHubUrl(apiUrl, '/hubs/notifications');
}

export const CHAT_HUB_URL = buildChatHubUrl(import.meta.env?.VITE_BASE_URL || '');
export const NOTIFICATION_HUB_URL = buildNotificationHubUrl(import.meta.env?.VITE_BASE_URL || '');

function buildConnection(accessTokenFactory, hubUrl = CHAT_HUB_URL) {
  return new signalR.HubConnectionBuilder()
    .withUrl(hubUrl, { accessTokenFactory })
    .withAutomaticReconnect()
    // Transport errors may contain URLs with credentials; show safe UI errors.
    .configureLogging(signalR.LogLevel.None)
    .build();
}

export function createChatService({ store = authSession, createConnection = buildConnection } = {}) {
  const consumers = new Set();
  const listeners = new Set();
  let entry = null;
  let status = 'Disconnected';
  let unsubscribeAuth;
  let stopping = Promise.resolve();

  function publish(nextStatus) {
    if (status === nextStatus) return;
    status = nextStatus;
    listeners.forEach(listener => listener());
  }

  function isCurrent(candidate) {
    return entry === candidate && consumers.size > 0 &&
      ['Patient', 'Doctor'].includes(store.getValidSession()?.role) && store.getSnapshot().version === candidate.version;
  }

  function dispose() {
    const old = entry;
    entry = null;
    publish('Disconnected');
    if (!old) return;
    old.connection.off('ReceiveMessage', old.receive);
    old.connection.off('MessagesRead', old.read);
    old.connection.off('ChatUpdated', old.chatUpdated);
    old.connection.off('UpdateUnreadCount', old.unreadCount);
    old.connection.off('ForceLogout', old.forceLogout);
    const stop = old.connection.stop().catch(() => {});
    // Wait for a pending negotiation to settle before starting a new session.
    stopping = Promise.all([stopping, stop, old.startPromise?.catch(() => {})]).then(() => undefined);
  }

  async function start(candidate) {
    if (!isCurrent(candidate)) throw new Error('Your chat session has ended.');
    if (candidate.startPromise) return candidate.startPromise;
    if (candidate.connection.state === signalR.HubConnectionState.Connected) return;
    if (candidate.connection.state !== signalR.HubConnectionState.Disconnected) return;
    publish('Connecting');
    const previousStop = stopping;
    candidate.startPromise = (async () => {
      await previousStop;
      try {
        if (!isCurrent(candidate)) return;
        await candidate.connection.start();
        if (isCurrent(candidate)) publish('Connected');
      } catch {
        if (isCurrent(candidate)) publish('Disconnected');
        throw new Error('Unable to connect to chat. Please try again.');
      } finally {
        candidate.startPromise = null;
      }
    })();
    return candidate.startPromise;
  }

  function syncSession() {
    const session = store.getValidSession();
    const { version } = store.getSnapshot();
    if (!consumers.size || !['Patient', 'Doctor'].includes(session?.role)) {
      dispose();
      return;
    }
    if (entry?.version === version) return;
    dispose();
    const candidate = { version, startPromise: null, readRequests: new Map() };
    candidate.connection = createConnection(() => {
      if (!isCurrent(candidate)) throw new Error('Your chat session has ended.');
      return store.getValidSession().token;
    });
    candidate.receive = message => {
      if (isCurrent(candidate) && isChatMessage(message)) {
        consumers.forEach(consumer => consumer.onMessage?.(message));
      }
    };
    candidate.read = receipt => {
      if (!isCurrent(candidate) || !Number.isSafeInteger(receipt?.chatId) || receipt.chatId <= 0 ||
          typeof receipt.readAt !== 'string' || !Number.isFinite(Date.parse(receipt.readAt))) return;
      consumers.forEach(consumer => consumer.onMessagesRead?.(receipt));
    };
    candidate.chatUpdated = update => {
      if (!isCurrent(candidate) || !Number.isSafeInteger(update?.chatId) || update.chatId <= 0) return;
      consumers.forEach(consumer => consumer.onChatUpdated?.(update));
    };
    candidate.unreadCount = count => {
      if (!isCurrent(candidate) || !Number.isSafeInteger(count) || count < 0) return;
      consumers.forEach(consumer => consumer.onUnreadCount?.(count));
    };
    candidate.forceLogout = payload => {
      if (isCurrent(candidate)) store.forceLogout(payload?.reason);
    };
    entry = candidate;
    candidate.connection.on('ReceiveMessage', candidate.receive);
    candidate.connection.on('MessagesRead', candidate.read);
    candidate.connection.on('ChatUpdated', candidate.chatUpdated);
    candidate.connection.on('UpdateUnreadCount', candidate.unreadCount);
    candidate.connection.on('ForceLogout', candidate.forceLogout);
    candidate.connection.onreconnecting(() => {
      if (isCurrent(candidate)) publish('Reconnecting');
    });
    candidate.connection.onreconnected(() => {
      if (!isCurrent(candidate)) return;
      publish('Connected');
      consumers.forEach(consumer => consumer.onReconnected?.());
    });
    candidate.connection.onclose(() => {
      if (isCurrent(candidate)) publish('Disconnected');
    });
    start(candidate).catch(() => {});
  }

  function acquire(consumer) {
    consumers.add(consumer);
    if (!unsubscribeAuth) unsubscribeAuth = store.subscribe(syncSession);
    syncSession();
    return () => {
      consumers.delete(consumer);
      // StrictMode may immediately reattach the page after its cleanup.
      queueMicrotask(() => {
        if (consumers.size) return;
        unsubscribeAuth?.();
        unsubscribeAuth = undefined;
        dispose();
      });
    };
  }

  async function sendMessage(chatId, content) {
    const candidate = entry;
    if (!Number.isSafeInteger(chatId) || chatId <= 0 || typeof content !== 'string' || !content.trim()) {
      throw new Error('Select a conversation and enter a message.');
    }
    if (!candidate || !isCurrent(candidate) || status !== 'Connected') {
      throw new Error('Chat is disconnected. Please reconnect before sending.');
    }
    let saved;
    try {
      saved = await candidate.connection.invoke('SendMessage', chatId, content.trim());
    } catch (error) {
      // The backend text comes after "HubException:" in the SignalR error message.
      const backendMessage = /HubException: (.+)$/s.exec(error?.message)?.[1]?.trim();
      throw new Error(backendMessage || 'Unable to send your message. Please try again.', { cause: error });
    }
    if (!isCurrent(candidate)) throw new Error('Your chat session has ended.');
    if (saved?.success === false && typeof saved.message === 'string' && saved.message.trim()) {
      throw new Error(saved.message);
    }
    if (!isChatMessage(saved) || saved.chatId !== chatId) {
      throw new Error('The server did not confirm this message. Please check the conversation before retrying.');
    }
    return saved;
  }

  async function markMessagesAsRead(chatId) {
    const candidate = entry;
    if (!Number.isSafeInteger(chatId) || chatId <= 0) throw new Error('Select a valid conversation.');
    if (!candidate || !isCurrent(candidate) || status !== 'Connected') {
      throw new Error('Chat is disconnected. Read status will synchronize after reconnecting.');
    }
    if (candidate.readRequests.has(chatId)) return candidate.readRequests.get(chatId);
    const request = (async () => {
      try {
        // Publish the shared promise before invoke, even if a transport throws synchronously.
        await Promise.resolve();
        if (!isCurrent(candidate) || candidate.connection.state !== signalR.HubConnectionState.Connected) {
          throw new Error('Chat is disconnected.');
        }
        await candidate.connection.invoke('MarkMessagesAsRead', chatId);
        if (!isCurrent(candidate)) throw new Error('Your chat session has ended.');
      } catch {
        throw new Error('Unable to update read status.');
      } finally {
        candidate.readRequests.delete(chatId);
      }
    })();
    candidate.readRequests.set(chatId, request);
    return request;
  }

  return {
    acquire,
    sendMessage,
    markMessagesAsRead,
    connectChat: () => entry ? start(entry) : Promise.reject(new Error('Your chat session has ended.')),
    subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener); },
    getSnapshot: () => status,
  };
}

// A small hub for notifications: it also listens for ForceLogout.
export function createNotificationService({ store = authSession, createConnection = accessTokenFactory => buildConnection(accessTokenFactory, NOTIFICATION_HUB_URL), scheduleRetry = setTimeout, cancelRetry = clearTimeout } = {}) {
  const consumers = new Set();
  let entry = null;
  let unsubscribeAuth;
  let stopping = Promise.resolve();
  const retryDelays = [1000, 3000, 5000];

  function isCurrent(candidate) {
    return entry === candidate && consumers.size > 0 &&
      ['Patient', 'Doctor', 'Admin'].includes(store.getValidSession()?.role) && store.getSnapshot().version === candidate.version;
  }

  function dispose() {
    const old = entry;
    entry = null;
    if (!old) return;
    cancelRetry(old.retryTimer);
    old.connection.off('ReceiveNotification', old.receive);
    old.connection.off('ForceLogout', old.forceLogout);
    stopping = Promise.all([stopping, old.connection.stop().catch(() => {}), old.startPromise]).then(() => undefined);
  }

  function start(candidate) {
    if (!isCurrent(candidate) || candidate.startPromise || candidate.connection.state !== signalR.HubConnectionState.Disconnected) return;
    const previousStop = stopping;
    candidate.startPromise = (async () => {
      await previousStop;
      try {
        if (!isCurrent(candidate)) return;
        await candidate.connection.start();
        // Recover events missed before the first successful connection.
        if (isCurrent(candidate) && candidate.retries > 0) consumers.forEach(consumer => consumer.onReconnected?.());
      } catch {
        if (isCurrent(candidate) && candidate.retries < retryDelays.length) {
          const delay = retryDelays[candidate.retries++];
          candidate.retryTimer = scheduleRetry(() => {
            candidate.retryTimer = null;
            start(candidate);
          }, delay);
        }
      } finally {
        candidate.startPromise = null;
      }
    })();
  }

  function syncSession() {
    const session = store.getValidSession();
    const { version } = store.getSnapshot();
    if (!consumers.size || !['Patient', 'Doctor', 'Admin'].includes(session?.role)) {
      dispose();
      return;
    }
    if (entry?.version === version) return;
    dispose();
    const candidate = { version, retries: 0, retryTimer: null, startPromise: null };
    candidate.connection = createConnection(() => {
      if (!isCurrent(candidate)) throw new Error('Your notification session has ended.');
      return store.getValidSession().token;
    });
    candidate.receive = notification => {
      if (isCurrent(candidate) && Number.isSafeInteger(notification?.id) && typeof notification.title === 'string') {
        consumers.forEach(consumer => consumer.onNotification?.(notification));
      }
    };
    candidate.forceLogout = payload => {
      if (isCurrent(candidate)) store.forceLogout(payload?.reason);
    };
    entry = candidate;
    candidate.connection.on('ReceiveNotification', candidate.receive);
    candidate.connection.on('ForceLogout', candidate.forceLogout);
    candidate.connection.onreconnected(() => {
      if (isCurrent(candidate)) consumers.forEach(consumer => consumer.onReconnected?.());
    });
    start(candidate);
  }

  function acquire(consumer) {
    consumers.add(consumer);
    if (!unsubscribeAuth) unsubscribeAuth = store.subscribe(syncSession);
    syncSession();
    return () => {
      consumers.delete(consumer);
      // StrictMode may immediately reattach the page after its cleanup.
      queueMicrotask(() => {
        if (consumers.size) return;
        unsubscribeAuth?.();
        unsubscribeAuth = undefined;
        dispose();
      });
    };
  }

  return { acquire };
}

export const chatService = createChatService();
export const notificationService = createNotificationService();
