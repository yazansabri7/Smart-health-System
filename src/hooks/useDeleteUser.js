import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';
import { authSession } from '../auth/session.js';

// variables = { userId, reason }. The reason is sent as the request body.
export default function useDeleteUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async variables => {
      if (authSession.getValidSession()?.role !== 'Admin') {
        throw new Error('Please sign in as an admin to delete a user.');
      }
      if (typeof variables.userId !== 'string' || variables.userId.trim() === '') {
        throw new Error('Unable to identify the selected user.');
      }
      const response = await api.delete(`/Admin/Admin/users/${encodeURIComponent(variables.userId)}`, { data: { reason: variables.reason } });
      if (response.data?.success === false) {
        throw new Error(response.data.message || 'Failed to delete the user.');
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
