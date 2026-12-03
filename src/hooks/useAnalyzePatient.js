import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';
import { authSession } from '../auth/session.js';

// The AI analysis can take up to 30 seconds, so this request waits longer than the default 15 seconds.
const ANALYZE_TIMEOUT = 60000;

// The variable is the patientId. The result is { success, message, data: analysis }.
export default function useAnalyzePatient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async patientId => {
      if (authSession.getValidSession()?.role !== 'Doctor') {
        throw new Error('Please sign in as a doctor to analyze a patient.');
      }
      if (!Number.isSafeInteger(patientId) || patientId <= 0) {
        throw new Error('Unable to identify the selected patient.');
      }
      const response = await api.post(`/HealthAnalysis/patient/${patientId}/analyze`, null, { timeout: ANALYZE_TIMEOUT });
      if (response.data?.success === false || !response.data?.data) {
        throw new Error(response.data?.message || 'Unable to analyze the patient.');
      }
      return response.data;
    },
    retry: false,
    onMutate: () => ({ version: authSession.getSnapshot().version }),
    onSuccess: (_data, patientId, context) => {
      if (authSession.getSnapshot().version === context.version) {
        return queryClient.invalidateQueries({ queryKey: ['patientAnalysisHistory', context.version, patientId] });
      }
    },
  });
}
