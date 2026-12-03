import { useEffect, useEffectEvent } from 'react';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';
import useAuth from '../auth/useAuth.js';
import { authSession } from '../auth/session.js';
import { notificationService } from '../services/signalrService.js';
import { chatKeys } from '../api/chat.js';
import { mergeNotificationPages, selectNotifications } from '../services/notificationPages.js';
import { compareBackendTimestamps, parseBackendTimestamp } from '../services/backendTimestamps.js';
import { resetPatientMedicalQueries } from '../services/patientAccess.js';

export default function useNotifications(open) {
  const { session, version } = useAuth();
  return useInfiniteQuery({
    queryKey: ['notifications', version],
    enabled: open && ['Patient', 'Doctor', 'Admin'].includes(session?.role),
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    initialPageParam: null,
    structuralSharing: mergeNotificationPages,
    select: selectNotifications,
    getNextPageParam: lastPage => lastPage.hasMore ? lastPage.nextCursor : undefined,
    queryFn: async ({ signal, pageParam }) => {
      const current = authSession.getValidSession();
      if (!['Patient', 'Doctor', 'Admin'].includes(current?.role) || authSession.getSnapshot().version !== version) {
        throw new Error('Your session has changed. Please sign in again.');
      }
      const params = { pageSize: 20 };
      if (pageParam) {
        params.cursorCreatedAt = pageParam.createdAt;
        params.cursorId = pageParam.id;
      }
      const response = await api.get('/Notifications', { signal, params });
      if (!authSession.getValidSession() || authSession.getSnapshot().version !== version) {
        throw new Error('Your session has changed. Please sign in again.');
      }
      const page = response.data?.data;
      if (response.data?.success === false || !Array.isArray(page?.items) || typeof page.hasMore !== 'boolean' ||
          (page.hasMore && (!parseBackendTimestamp(page.nextCursor?.createdAt) || !Number.isSafeInteger(page.nextCursor?.id) || page.nextCursor.id <= 0)) ||
          (pageParam && page.hasMore && page.nextCursor.createdAt === pageParam.createdAt && page.nextCursor.id === pageParam.id)) {
        throw new Error('Unable to load notifications. Please try again.');
      }
      return page;
    },
  });
}

// Store the latest server event, preserving pages and their original cursors.
export function addNotificationToCache(queryClient, version, notification, role) {
  const cached = queryClient.getQueryData(['notifications', version]);
  const existing = cached && selectNotifications(cached).items.find(item => item.id === notification.id);
  if (existing && compareBackendTimestamps(notification.createdAt, existing.createdAt) < 0) return;
  if (existing && Object.keys(existing).length === Object.keys(notification).length &&
      Object.entries(notification).every(([key, value]) => existing[key] === value)) return;
  queryClient.setQueryData(['notifications', version], old => {
    const data = old || { pages: [], pageParams: [] };
    return mergeNotificationPages(data, { ...data, liveUpdates: [notification, ...(data.liveUpdates || []).filter(item => item.id !== notification.id)] });
  });
  const refreshes = [];
  if (!existing || existing.isRead !== notification.isRead || typeof notification.isRead !== 'boolean' ||
      !Number.isSafeInteger(queryClient.getQueryData(['unreadCount', version]))) {
    refreshes.push(queryClient.invalidateQueries({ queryKey: ['unreadCount', version] }));
  }
  // Equal timestamps cannot distinguish a delayed event from a new read-state
  // transition. Let the server resolve that case, including a recent mark-read.
  if (existing && existing.isRead !== notification.isRead &&
      compareBackendTimestamps(existing.createdAt, notification.createdAt) === 0) {
    refreshes.push(queryClient.invalidateQueries({ queryKey: ['notifications', version] }));
  }
  // Type 1 also covers reconnection; type 9 covers removal by either role or Admin.
  if (role === 'Doctor' && notification.type === 9) {
    const chats = queryClient.getQueryData(chatKeys.chats(version, role));
    const patientId = chats?.find(chat => chat.id === Number(notification.referenceId))?.patientId;
    refreshes.push(resetPatientMedicalQueries(queryClient, version, patientId));
  }
  if ((role === 'Doctor' && notification.type === 1) || notification.type === 9) {
    refreshes.push(refreshConnectionQueries(queryClient, version, role));
  }
  return Promise.all(refreshes);
}

// Shared recovery for the existing chat and notification transports.
export function refreshConnectionQueries(queryClient, version, role) {
  if (!['Patient', 'Doctor'].includes(role)) return Promise.resolve();
  const keys = [chatKeys.chats(version, role), ...(role === 'Doctor'
    ? [['myPatients', version], ['doctorProfile', version]]
    : [['availableDoctors', version]])];
  return Promise.all(keys.map(async queryKey => {
    // An in-flight response may predate the notification, including the first load.
    await queryClient.cancelQueries({ queryKey });
    return queryClient.invalidateQueries({ queryKey });
  }));
}

// Reuses one notifications hub connection across the authenticated dashboard.
export function useNotificationConnection(onNotification) {
  const queryClient = useQueryClient();
  const { session, version } = useAuth();
  const enabled = ['Patient', 'Doctor', 'Admin'].includes(session?.role);
  const showNotification = useEffectEvent(notification => onNotification?.(notification));
  useEffect(() => {
    if (!enabled) return;
    return notificationService.acquire({
      onNotification: notification => {
        if (authSession.getSnapshot().version !== version) return;
        addNotificationToCache(queryClient, version, notification, session.role);
        showNotification(notification);
      },
      onReconnected: () => {
        if (authSession.getSnapshot().version !== version) return;
        if (session.role === 'Doctor') resetPatientMedicalQueries(queryClient, version);
        refreshConnectionQueries(queryClient, version, session.role);
        queryClient.invalidateQueries({ queryKey: ['notifications', version] });
        queryClient.invalidateQueries({ queryKey: ['unreadCount', version] });
      },
    });
  }, [enabled, version, session?.role, queryClient]);
}

// Where a notification takes the user (by its type); null means stay on the page.
export function getNotificationTarget(notification, role) {
  const type = notification.type;
  let path = null;
  if (type === 1 || type === 2) {
    if (role === 'Doctor') path = '/doctor/patients';
  } else if (type === 3) {
    if (role === 'Patient') path = '/patient/medications';
  } else if (type === 4) {
    if (role === 'Doctor' || role === 'Patient') path = role === 'Doctor' ? '/doctor/messages' : '/patient/messages';
  } else if (type === 6) {
    if (role === 'Admin') path = '/admin/doctors';
  } else if (type === 9) {
    if (role === 'Doctor' || role === 'Patient') path = role === 'Doctor' ? '/doctor/patients' : '/patient/doctors';
  }
  if (!path) return null;
  // For a new message the reference is the chat ID, so the chat page can open it.
  return { path, state: type === 4 ? { chatId: Number(notification.referenceId) } : undefined };
}
