import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client.js';
import useAuth from '../auth/useAuth.js';
import { authSession } from '../auth/session.js';

// filters = { role, search, status, page, pageSize }. Empty values are not sent.
export default function useAdminUsers(filters) {
  const { session, version } = useAuth();
  return useQuery({
    queryKey: ['adminUsers', version, filters],
    enabled: session?.role === 'Admin',
    placeholderData: (previousData, previousQuery) => previousQuery?.queryKey[1] === version ? previousData : undefined,
    staleTime: 30000,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      if (authSession.getValidSession()?.role !== 'Admin' || authSession.getSnapshot().version !== version) {
        throw new Error('Your session has changed. Please sign in again.');
      }
      const params = {};
      for (const [key, value] of Object.entries(filters)) {
        if (value !== '' && value != null) params[key] = value;
      }
      const response = await api.get('/Admin/Admin/users', { params, signal });
      if (!authSession.getValidSession() || authSession.getSnapshot().version !== version) {
        throw new Error('Your session has changed. Please sign in again.');
      }
      const result = response.data?.data;
      if (response.data?.success === false || !Array.isArray(result?.items)) {
        throw new Error(response.data?.message || 'Unable to load the users.');
      }
      return result;
    },
  });
}
