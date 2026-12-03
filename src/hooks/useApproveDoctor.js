import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';
import { authSession } from '../auth/session.js';

export default function useApproveDoctor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async doctorId => {
      if (authSession.getValidSession()?.role !== 'Admin') {
        throw new Error('Please sign in as an admin to approve a doctor.');
      }
      if (!Number.isSafeInteger(doctorId) || doctorId <= 0) {
        throw new Error('Unable to identify the selected doctor.');
      }
      const response = await api.post(`/Admin/Admin/doctors/${doctorId}/approve`);
      if (response.data?.success === false) {
        throw new Error(response.data.message || 'Failed to approve the doctor.');
      }
      return response.data;
    },
    retry: false,
    onMutate: () => ({ version: authSession.getSnapshot().version }),
    onSuccess: (_data, _variables, context) => {
      if (authSession.getSnapshot().version === context.version) {
        return Promise.all([
          queryClient.invalidateQueries({ queryKey: ['adminDoctors', context.version] }),
          queryClient.invalidateQueries({ queryKey: ['adminStats', context.version] }),
        ]);
      }
    },
  });
}
