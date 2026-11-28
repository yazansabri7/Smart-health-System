import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client.js';
import useAuth from '../auth/useAuth.js';
import { authSession } from '../auth/session.js';

export default function usePatientDetails(patientId) {
  const { session, version } = useAuth();
  const validId = Number.isSafeInteger(patientId) && patientId > 0;
  return useQuery({
    queryKey: ['patientDetails', version, patientId],
    enabled: validId && session?.role === 'Doctor',
    staleTime: 60000,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      if (!validId || authSession.getValidSession()?.role !== 'Doctor' || authSession.getSnapshot().version !== version) {
        throw new Error('Your session has changed. Please sign in again.');
      }
      const response = await api.get(`/Doctor/Doctor/PatientDetails/${patientId}`, { signal });
      if (!authSession.getValidSession() || authSession.getSnapshot().version !== version) {
        throw new Error('Your session has changed. Please sign in again.');
      }
      const patient = response.data?.data;
      if (response.data?.success === false || !patient || typeof patient !== 'object' || Array.isArray(patient)) {
        throw new Error('Unable to load patient details.');
      }
      return patient;
    },
  });
}
