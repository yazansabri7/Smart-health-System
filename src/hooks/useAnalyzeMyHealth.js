import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';
import { authSession } from '../auth/session.js';

// The AI analysis can take up to 30 seconds, so this request waits longer than the default 15 seconds.
const ANALYZE_TIMEOUT = 60000;

// variables = { force } (optional). The result is { success, message, data: analysis }.
export default function useAnalyzeMyHealth() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async variables => {
      if (authSession.getValidSession()?.role !== 'Patient') {
        throw new Error('Please sign in as a patient to analyze your health.');
      }
      const response = await api.post('/HealthAnalysis/my/analyze', null, {
        params: variables?.force ? { force: true } : undefined,
        timeout: ANALYZE_TIMEOUT,
      });
      if (response.data?.success === false || !response.data?.data) {
        throw new Error(response.data?.message || 'Unable to analyze your health.');
      }
      return response.data;
    },
    retry: false,
    onMutate: () => ({ version: authSession.getSnapshot().version }),
    onSuccess: (_data, _variables, context) => {
      if (authSession.getSnapshot().version === context.version) {
        return Promise.all([
          queryClient.invalidateQueries({ queryKey: ['myAnalysisHistory', context.version] }),
          queryClient.invalidateQueries({ queryKey: ['myReadings', context.version, 'dashboard'] }),
        ]);
      }
    },
  });
}
