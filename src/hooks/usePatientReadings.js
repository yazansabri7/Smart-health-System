import { useInfiniteQuery } from '@tanstack/react-query';
import { getPatientReadings, READINGS_PAGE_SIZE, selectReadingPages } from '../api/readings.js';
import useAuth from '../auth/useAuth.js';
import { authSession } from '../auth/session.js';

export default function usePatientReadings(patientId) {
  const { session, version } = useAuth();

  return useInfiniteQuery({
    queryKey: ['patientReadings', version, patientId],
    enabled: session?.role === 'Doctor' && Number.isSafeInteger(patientId) && patientId > 0,
    staleTime: 60000,
    retry: false,
    refetchOnWindowFocus: false,
    initialPageParam: 1,
    queryFn: async ({ signal, pageParam }) => {
      if (authSession.getValidSession()?.role !== 'Doctor' || authSession.getSnapshot().version !== version) {
        throw new Error('Your session has changed. Please sign in again.');
      }
      const readings = await getPatientReadings(patientId, { signal, page: pageParam, pageSize: READINGS_PAGE_SIZE });
      if (!authSession.getValidSession() || authSession.getSnapshot().version !== version) {
        throw new Error('Your session has changed. Please sign in again.');
      }
      return readings;
    },
    // A page with fewer items than the page size is the last page.
    getNextPageParam: (lastPage, allPages) => (lastPage.length < READINGS_PAGE_SIZE ? undefined : allPages.length + 1),
    select: selectReadingPages,
  });
}
