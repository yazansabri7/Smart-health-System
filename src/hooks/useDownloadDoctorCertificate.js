import { useMutation } from '@tanstack/react-query';
import { api } from '../api/client.js';
import { authSession } from '../auth/session.js';

export default function useDownloadDoctorCertificate() {
  return useMutation({
    mutationFn: async doctorId => {
      if (authSession.getValidSession()?.role !== 'Admin') {
        throw new Error('Please sign in as an admin to download a certificate.');
      }
      if (!Number.isSafeInteger(doctorId) || doctorId <= 0) {
        throw new Error('Unable to identify the selected doctor.');
      }
      let response;
      try {
        response = await api.get(`/Admin/Admin/doctors/${doctorId}/certificate`, { responseType: 'blob' });
      } catch (error) {
        // With responseType "blob" an error body is also a Blob, so read the backend message from it.
        if (error.response?.data instanceof Blob) {
          try {
            error.response.data = JSON.parse(await error.response.data.text());
          } catch {
            // Keep the original error if the body is not JSON.
          }
        }
        throw error;
      }

      // Use the file name from the Content-Disposition header, or "certificate".
      const header = response.headers['content-disposition'] || '';
      const match = header.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
      let fileName = 'certificate';
      if (match) {
        try {
          fileName = decodeURIComponent(match[1]);
        } catch {
          fileName = match[1];
        }
      }

      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    },
    retry: false,
  });
}
