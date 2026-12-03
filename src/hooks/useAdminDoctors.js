import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client.js';
import useAuth from '../auth/useAuth.js';
import { authSession } from '../auth/session.js';

// status is "Pending", "Approved" or "Rejected".
export default function useAdminDoctors(status) {
  const { session, version } = useAuth();
  return useQuery({
    queryKey: ['adminDoctors', version, status],
    enabled: session?.role === 'Admin',
    staleTime: 60000,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      if (authSession.getValidSession()?.role !== 'Admin' || authSession.getSnapshot().version !== version) {
        throw new Error('Your session has changed. Please sign in again.');
      }
      const response = await api.get('/Admin/Admin/doctors', { params: { status }, signal });
      if (!authSession.getValidSession() || authSession.getSnapshot().version !== version) {
        throw new Error('Your session has changed. Please sign in again.');
      }
      if (response.data?.success === false || !Array.isArray(response.data?.data)) {
        throw new Error(response.data?.message || 'Unable to load the doctors.');
      }
      return response.data.data;
    },
  });
}
