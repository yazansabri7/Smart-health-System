import { compareBackendTimestamps } from './backendTimestamps.js';

export function selectNotifications(data) {
  const byId = new Map();
  for (const item of [...(data.liveUpdates || []), ...data.pages.flatMap(page => page.items)]) {
    const previous = byId.get(item.id);
    if (!previous || compareBackendTimestamps(item.createdAt, previous.createdAt) > 0) byId.set(item.id, item);
  }
  return {
    items: [...byId.values()].sort((first, second) => compareBackendTimestamps(second.createdAt, first.createdAt) || second.id - first.id),
  };
}

// React Query calls this when REST finishes, including pagination started before
// a hub event. Retain events until a response confirms their server version.
export function mergeNotificationPages(previous, incoming) {
  // React Query also applies structural sharing to the selected UI result.
  if (!Array.isArray(incoming?.pages)) return incoming;
  const returned = incoming.pages.flatMap(page => page.items);
  const liveUpdates = incoming.liveUpdates ?? (previous?.liveUpdates || []).filter(update => {
    const server = returned.find(item => item.id === update.id);
    return !server || compareBackendTimestamps(server.createdAt, update.createdAt) < 0;
  });
  const liveIds = new Set(liveUpdates.map(item => item.id));
  const seen = new Set();
  const pages = incoming.pages.map((page, index) => ({
    ...page,
    items: [...(index === 0 ? liveUpdates : []), ...page.items.filter(item => !liveIds.has(item.id))].filter(item => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    }),
  }));
  return { ...incoming, pages, liveUpdates };
}
