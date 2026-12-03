import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';
import { authSession } from '../auth/session.js';

export default function useUploadProfilePicture(role = 'Doctor') {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (file) => {
      if (!['Doctor', 'Patient', 'Admin'].includes(role) || authSession.getValidSession()?.role !== role) throw new Error('Please sign in again.');
      const data = new FormData();
      data.append('file', file);
      const response = await api.post('/Account/ProfilePicture', data);
      if (response.data?.success === false) throw new Error(response.data.message || 'Unable to update profile picture.');
    },
    retry: false,
    onMutate: () => ({ version: authSession.getSnapshot().version, role }),
    onSuccess: (_data, _variables, context) => {
      if (authSession.getSnapshot().version === context.version) {
        return queryClient.invalidateQueries({ queryKey: [{ Patient: 'patientProfile', Admin: 'adminProfile' }[context.role] || 'doctorProfile', context.version] });
      }
    },
  });
}
