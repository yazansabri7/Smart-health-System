import { useQuery } from '@tanstack/react-query';
import { getDashboardReadings } from '../api/readings.js';
import useAuth from '../auth/useAuth.js';
import { authSession } from '../auth/session.js';

// Retrieve the full 30-day window, with cancellation and a bounded request limit.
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
      const asOf = Date.now();
      const readings = await getDashboardReadings({ signal, now: asOf });
      if (!authSession.getValidSession() || authSession.getSnapshot().version !== version) {
        throw new Error('Your session has changed. Please sign in again.');
      }
      return { readings, asOf };
    },
  });
}
