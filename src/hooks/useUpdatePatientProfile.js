import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';
import { authSession } from '../auth/session.js';

export default function useUpdatePatientProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async values => {
      if (authSession.getValidSession()?.role !== 'Patient') {
        throw new Error('Please sign in as a patient to update your profile.');
      }
      const data = {};
      for (const field of ['fullName', 'phoneNumber', 'city', 'height', 'weight']) {
        if (Object.hasOwn(values, field)) data[field] = values[field];
      }
      const response = await api.post('/Patient/Patient/profile', data);
      if (response.data?.success === false) {
        throw new Error(response.data?.message || 'Unable to update your profile. Please try again.');
      }
      return response.data;
    },
    retry: false,
    onMutate: () => ({ version: authSession.getSnapshot().version }),
    onSuccess: (_data, _variables, context) => {
      if (authSession.getSnapshot().version === context.version) {
        return queryClient.invalidateQueries({ queryKey: ['patientProfile', context.version] });
      }
    },
  });
}
