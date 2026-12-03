import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';
import { authSession } from '../auth/session.js';

// Creates an approved doctor. The certificate file is optional.
export default function useCreateDoctor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async values => {
      if (authSession.getValidSession()?.role !== 'Admin') {
        throw new Error('Please sign in as an admin to add a doctor.');
      }
      const formData = new FormData();
      for (const field of ['fullName', 'userName', 'email', 'password', 'phoneNumber', 'gender', 'dateOfBirth', 'city', 'specialization']) {
        formData.append(field, values[field]);
      }
      if (values.certificate) formData.append('certificateFile', values.certificate);
      const response = await api.post('/Admin/Admin/doctors', formData);
      if (response.data?.success === false) {
        throw new Error(response.data.message || 'Failed to add the doctor.');
      }
      return response.data;
    },
    retry: false,
    onMutate: () => ({ version: authSession.getSnapshot().version }),
    onSuccess: (_data, _variables, context) => {
      if (authSession.getSnapshot().version === context.version) {
        return Promise.all([
          queryClient.invalidateQueries({ queryKey: ['adminDoctors', context.version] }),
          queryClient.invalidateQueries({ queryKey: ['adminUsers', context.version] }),
          queryClient.invalidateQueries({ queryKey: ['adminStats', context.version] }),
          queryClient.invalidateQueries({ queryKey: ['adminAuditLogs', context.version] }),
        ]);
      }
    },
  });
}
