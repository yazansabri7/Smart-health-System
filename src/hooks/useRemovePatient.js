import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';
import { authSession } from '../auth/session.js';
import { chatKeys } from '../api/chat.js';
import { resetPatientMedicalQueries } from '../services/patientAccess.js';

export default function useRemovePatient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async patientId => {
      if (authSession.getValidSession()?.role !== 'Doctor') {
        throw new Error('Please sign in as a doctor to remove a patient.');
      }
      if (!Number.isSafeInteger(patientId) || patientId <= 0) {
        throw new Error('Unable to identify the selected patient.');
      }
      const response = await api.delete(`/Doctor/Doctor/MyPatients/${patientId}`);
      if (response.data?.success === false) {
        throw new Error(response.data.message || 'Failed to remove the patient.');
      }
      return response.data;
    },
    retry: false,
    onMutate: () => ({ version: authSession.getSnapshot().version }),
    onSuccess: (_data, patientId, context) => {
      if (authSession.getSnapshot().version === context.version) {
        return Promise.all([
          resetPatientMedicalQueries(queryClient, context.version, patientId),
          queryClient.invalidateQueries({ queryKey: ['myPatients', context.version] }),
          queryClient.invalidateQueries({ queryKey: ['doctorProfile', context.version] }),
          queryClient.invalidateQueries({ queryKey: chatKeys.chats(context.version, 'Doctor') }),
        ]);
      }
    },
  });
}
