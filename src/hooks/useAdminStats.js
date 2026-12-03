import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client.js';
import useAuth from '../auth/useAuth.js';
import { authSession } from '../auth/session.js';

export default function useAdminStats() {
  const { session, version } = useAuth();
  return useQuery({
    queryKey: ['adminStats', version],
    enabled: session?.role === 'Admin',
    staleTime: 60000,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      if (authSession.getValidSession()?.role !== 'Admin' || authSession.getSnapshot().version !== version) {
        throw new Error('Your session has changed. Please sign in again.');
      }
      const response = await api.get('/Admin/Admin/stats', { signal });
      if (!authSession.getValidSession() || authSession.getSnapshot().version !== version) {
        throw new Error('Your session has changed. Please sign in again.');
      }
      const stats = response.data?.data;
      if (response.data?.success === false || !stats || typeof stats !== 'object' || Array.isArray(stats)) {
        throw new Error(response.data?.message || 'Unable to load the statistics.');
      }
      return stats;
    },
  });
}
