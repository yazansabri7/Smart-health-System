import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';
import { authSession } from '../auth/session.js';

export default function useRemoveProfilePicture() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (authSession.getValidSession()?.role !== 'Doctor') throw new Error('Please sign in as a doctor.');
      
      const response = await api.delete('/Account/ProfilePicture');
      if (response.data?.success === false) throw new Error(response.data.message || 'Unable to update profile picture.');
    },
    retry: false,
    onMutate: () => ({ version: authSession.getSnapshot().version }),
    onSuccess: (_data, _variables, context) => {
      if (authSession.getSnapshot().version === context.version) {
        return queryClient.invalidateQueries({ queryKey: ['doctorProfile', context.version] });
      }
    },
  });
}
