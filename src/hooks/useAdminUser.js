import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client.js';
import useAuth from '../auth/useAuth.js';
import { authSession } from '../auth/session.js';

export default function useAdminUser(userId) {
  const { session, version } = useAuth();
  return useQuery({
    queryKey: ['adminUser', version, userId],
    enabled: session?.role === 'Admin' && !!userId,
    staleTime: 30000,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      if (authSession.getValidSession()?.role !== 'Admin' || authSession.getSnapshot().version !== version) {
        throw new Error('Your session has changed. Please sign in again.');
      }
      const response = await api.get(`/Admin/Admin/users/${encodeURIComponent(userId)}`, { signal });
      if (!authSession.getValidSession() || authSession.getSnapshot().version !== version) {
        throw new Error('Your session has changed. Please sign in again.');
      }
      const user = response.data?.data;
      if (response.data?.success === false || !user || typeof user !== 'object' || Array.isArray(user)) {
        throw new Error(response.data?.message || 'Unable to load the user.');
      }
      return user;
    },
  });
}
