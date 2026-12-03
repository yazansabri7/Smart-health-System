import { useQuery } from '@tanstack/react-query';
import { chatKeys, getPatientChats, getDoctorChats } from '../api/chat.js';
import useAuth from '../auth/useAuth.js';
import { authSession } from '../auth/session.js';
import { totalUnread } from '../services/chatReadReceipts.js';

export default function useChats(role = 'Patient') {
  const { session, version } = useAuth();
  return useQuery({
    queryKey: chatKeys.chats(version, role),
    enabled: session?.role === role && ['Patient', 'Doctor'].includes(role),
    staleTime: 60000,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      if (authSession.getValidSession()?.role !== role || authSession.getSnapshot().version !== version) throw new Error('Your session has ended.');
      const getChats = role === 'Doctor' ? getDoctorChats : getPatientChats;
      const chats = await getChats({ signal });
      if (!authSession.getValidSession() || authSession.getSnapshot().version !== version) throw new Error('Your session has changed.');
      return chats;
    },
  });
}

// Total unread messages: the newest hub total, or the sum from the chats list.
export function useUnreadMessagesCount(role = 'Patient') {
  const chats = useChats(role);
  const { version } = useAuth();
  const hubTotal = useQuery({ queryKey: chatKeys.unread(version, role), queryFn: () => null, enabled: false });
  return hubTotal.data ?? totalUnread(chats.data);
}
