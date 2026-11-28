import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client.js';
import useAuth from '../auth/useAuth.js';
import { authSession } from '../auth/session.js';

export default function useDoctorProfile() {
  const { session, version } = useAuth();
  return useQuery({
    queryKey: ['doctorProfile', version],
    enabled: session?.role === 'Doctor',
    staleTime: 60000,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      if (authSession.getValidSession()?.role !== 'Doctor' || authSession.getSnapshot().version !== version) {
        throw new Error('Your session has changed. Please sign in again.');
      }
      const response = await api.get('/Doctor/Doctor/profile', { signal });
      if (!authSession.getValidSession() || authSession.getSnapshot().version !== version) {
        throw new Error('Your session has changed. Please sign in again.');
      }
      const profile = response.data?.data;
      if (response.data?.success === false || !profile || typeof profile !== 'object' || Array.isArray(profile)) {
        throw new Error('Unable to load your profile.');
      }
      return profile;
    },
  });
}
