import { useQuery } from '@tanstack/react-query';
import { getMyReadings } from '../api/readings.js';
import useAuth from '../auth/useAuth.js';
import { authSession } from '../auth/session.js';

// One big page of readings for the dashboard charts (the history page loads 20 at a time).
// The key starts with ['myReadings', version], so adding or deleting a reading refreshes it too.
export default function useDashboardReadings() {
  const { session, version } = useAuth();

  return useQuery({
    queryKey: ['myReadings', version, 'dashboard'],
    enabled: session?.role === 'Patient',
    staleTime: 60000,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      if (authSession.getValidSession()?.role !== 'Patient' || authSession.getSnapshot().version !== version) {
        throw new Error('Your session has changed. Please sign in again.');
      }
      const readings = await getMyReadings({ signal, page: 1, pageSize: 100 });
      if (!authSession.getValidSession() || authSession.getSnapshot().version !== version) {
        throw new Error('Your session has changed. Please sign in again.');
      }
      return readings;
    },
  });
}
