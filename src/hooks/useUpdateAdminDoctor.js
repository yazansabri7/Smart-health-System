import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';
import { authSession } from '../auth/session.js';

// variables = { doctorId, isAvailable, maxPatients, specialization }
export default function useUpdateAdminDoctor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async variables => {
      if (authSession.getValidSession()?.role !== 'Admin') {
        throw new Error('Please sign in as an admin to edit a doctor.');
      }
      if (!Number.isSafeInteger(variables.doctorId) || variables.doctorId <= 0) {
        throw new Error('Unable to identify the selected doctor.');
      }
      const response = await api.patch(`/Admin/Admin/doctors/${variables.doctorId}`, { isAvailable: variables.isAvailable, maxPatients: variables.maxPatients, specialization: variables.specialization });
      if (response.data?.success === false) {
        throw new Error(response.data.message || 'Failed to update the doctor.');
      }
      return response.data;
    },
    retry: false,
    onMutate: () => ({ version: authSession.getSnapshot().version }),
    onSuccess: (_data, _variables, context) => {
      if (authSession.getSnapshot().version === context.version) {
        return Promise.all([
          queryClient.invalidateQueries({ queryKey: ['adminUsers', context.version] }),
          queryClient.invalidateQueries({ queryKey: ['adminUser', context.version] }),
          queryClient.invalidateQueries({ queryKey: ['adminStats', context.version] }),
          queryClient.invalidateQueries({ queryKey: ['adminDoctors', context.version] }),
          queryClient.invalidateQueries({ queryKey: ['adminAuditLogs', context.version] }),
        ]);
      }
    },
  });
}
