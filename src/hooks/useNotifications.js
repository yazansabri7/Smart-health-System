import { useEffect, useEffectEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';
import useAuth from '../auth/useAuth.js';
import { authSession } from '../auth/session.js';
import { notificationService } from '../services/signalrService.js';
import { chatKeys } from '../api/chat.js';

export default function useNotifications(open) {
  const { session, version } = useAuth();
  return useQuery({
    queryKey: ['notifications', version],
    enabled: open && ['Patient', 'Doctor', 'Admin'].includes(session?.role),
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      const current = authSession.getValidSession();
      if (!['Patient', 'Doctor', 'Admin'].includes(current?.role) || authSession.getSnapshot().version !== version) {
        throw new Error('Your session has changed. Please sign in again.');
      }
      const response = await api.get('/Notifications', { signal });
      if (!authSession.getValidSession() || authSession.getSnapshot().version !== version) {
        throw new Error('Your session has changed. Please sign in again.');
      }
      if (response.data?.success === false || !Array.isArray(response.data?.data?.items)) {
        throw new Error('Unable to load notifications. Please try again.');
      }
      return response.data.data;
    },
  });
}

// Puts a new notification at the top of the list and raises the unread count.
export function addNotificationToCache(queryClient, version, notification, role) {
  queryClient.setQueryData(['notifications', version], old => {
    if (!old) return old;
    return { ...old, items: [notification, ...old.items.filter(item => item.id !== notification.id)] };
  });
  if (notification.isRead === false) {
    queryClient.setQueryData(['unreadCount', version], old => (Number.isSafeInteger(old) ? old + 1 : old));
  }
  // Type 1 also covers reconnection; type 9 covers removal by either role or Admin.
  if ((role === 'Doctor' && notification.type === 1) || notification.type === 9) {
    return refreshConnectionQueries(queryClient, version, role);
  }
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
    path = role === 'Doctor' ? '/doctor/messages' : '/patient/messages';
  } else if (type === 6) {
    if (role === 'Admin') path = '/admin/doctors';
  } else if (type === 9) {
    path = role === 'Doctor' ? '/doctor/patients' : '/patient/doctors';
  }
  if (!path) return null;
  // For a new message the reference is the chat ID, so the chat page can open it.
  return { path, state: type === 4 ? { chatId: Number(notification.referenceId) } : undefined };
}
