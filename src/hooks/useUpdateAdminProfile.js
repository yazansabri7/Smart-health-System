import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';
import { authSession } from '../auth/session.js';

export default function useUpdateAdminProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async values => {
      if (authSession.getValidSession()?.role !== 'Admin') {
        throw new Error('Please sign in as an admin to update your profile.');
      }
      const response = await api.post('/Admin/Admin/profile', {
        fullName: values.fullName,
        phoneNumber: values.phoneNumber,
        city: values.city,
      });
      if (response.data?.success === false) {
        throw new Error(response.data.message || 'Unable to update your profile. Please try again.');
      }
      return response.data;
    },
    retry: false,
    onMutate: () => ({ version: authSession.getSnapshot().version }),
    onSuccess: (_data, _variables, context) => {
      if (authSession.getSnapshot().version === context.version) {
        return queryClient.invalidateQueries({ queryKey: ['adminProfile', context.version] });
      }
    },
  });
}
