import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';
import { authSession } from '../auth/session.js';

// The variable is the userId (a string, like a GUID).
export default function useRestoreUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async userId => {
      if (authSession.getValidSession()?.role !== 'Admin') {
        throw new Error('Please sign in as an admin to restore a user.');
      }
      if (typeof userId !== 'string' || userId.trim() === '') {
        throw new Error('Unable to identify the selected user.');
      }
      const response = await api.post(`/Admin/Admin/users/${encodeURIComponent(userId)}/restore`);
      if (response.data?.success === false) {
        throw new Error(response.data.message || 'Failed to restore the user.');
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
