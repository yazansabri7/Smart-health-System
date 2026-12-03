// Reset also clears active observers immediately and cancels their old requests.
// Inactive patient data must be re-authorized on the next visit.
export function resetPatientMedicalQueries(queryClient, version, patientId) {
  return Promise.all(['patientDetails', 'patientReadings', 'patientMedications'].map(name => {
    const queryKey = Number.isSafeInteger(patientId) && patientId > 0 ? [name, version, patientId] : [name, version];
    return queryClient.resetQueries({ queryKey });
  }));
}
