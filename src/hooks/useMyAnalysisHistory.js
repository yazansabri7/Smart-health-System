import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client.js';
import useAuth from '../auth/useAuth.js';
import { authSession } from '../auth/session.js';

// The newest analyses first. take is between 1 and 50.
export default function useMyAnalysisHistory(take = 10) {
  const { session, version } = useAuth();
  return useQuery({
    queryKey: ['myAnalysisHistory', version, take],
    enabled: session?.role === 'Patient',
    staleTime: 60000,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      if (authSession.getValidSession()?.role !== 'Patient' || authSession.getSnapshot().version !== version) {
        throw new Error('Your session has changed. Please sign in again.');
      }
      const response = await api.get('/HealthAnalysis/my/history', { params: { take }, signal });
      if (!authSession.getValidSession() || authSession.getSnapshot().version !== version) {
        throw new Error('Your session has changed. Please sign in again.');
      }
      if (response.data?.success === false || !Array.isArray(response.data?.data)) {
        throw new Error(response.data?.message || 'Unable to load your analyses.');
      }
      return response.data.data;
    },
  });
}
