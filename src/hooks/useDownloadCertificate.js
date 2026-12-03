import { useMutation } from '@tanstack/react-query';
import { api } from '../api/client.js';
import { authSession } from '../auth/session.js';

export default function useDownloadCertificate() {
  return useMutation({
    mutationFn: async () => {
      if (authSession.getValidSession()?.role !== 'Doctor') {
        throw new Error('Please sign in as a doctor to download your certificate.');
      }
      let response;
      try {
        response = await api.get('/Doctor/Doctor/certificate', { responseType: 'blob' });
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
