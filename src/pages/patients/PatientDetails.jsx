import TemporaryAlert from '../../components/layout/TemporaryAlert.jsx';
import { useState } from 'react';
import { Alert, Avatar, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Paper, Skeleton, Stack, Typography } from '@mui/material';
import { Link, useNavigate, useParams } from 'react-router-dom';
import MaterialIcon from '../../components/layout/MaterialIcon';
import usePatientDetails from '../../hooks/usePatientDetails.js';
import usePatientReadings from '../../hooks/usePatientReadings.js';
import usePatientMedications from '../../hooks/usePatientMedications.js';
import ReadingHistory from '../readings/ReadingHistory.jsx';
import PatientAnalysisSection from '../readings/PatientAnalysisSection.jsx';
import useRemovePatient from '../../hooks/useRemovePatient.js';
import { formatMedicationCreatedAt } from '../../services/medicationDates.js';

export default function PatientDetails() {
  const { patientId: routeId } = useParams();
  const patientId = /^[1-9]\d*$/.test(routeId || '') ? Number(routeId) : NaN;
  const validId = Number.isSafeInteger(patientId) && patientId > 0;
  const { data: patient, isPending, isError, error, refetch, isFetching } = usePatientDetails(patientId);
  const name = patient?.fullName?.trim() || '';
  const initials = name.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  const birthDate = patient?.dateOfBirth ? new Date(patient.dateOfBirth) : null;
  const birthday = birthDate && !Number.isNaN(birthDate.getTime())
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(birthDate) : null;
  const status = error?.response?.status;
  const readings = usePatientReadings(patientId);
  const medications = usePatientMedications(patientId);

  // A 400 "not assigned" answer means the patient was unlinked, so show the backend message.
  function loadErrorText(queryError, fallback) {
    const message = queryError?.response?.data?.message;
    if (queryError?.response?.status === 400 && typeof message === 'string' && message.toLowerCase().includes('not assigned')) {
      return message;
    }
    return fallback;
  }
  const request = useRemovePatient();
  const navigate = useNavigate();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const backendMessage = request.error?.response?.data?.message || request.error?.message;

  async function handleRemovePatient() {
    try {
      const result = await request.mutateAsync(patientId);
      navigate('/doctor/patients', { state: { message: result?.message || 'Patient removed successfully.' } });
    } catch {
      // The mutation error is displayed in the dialog; allow the doctor to retry.
    }
  }

  function closeDialog() {
    if (request.isPending) return;
    setConfirmOpen(false);
  }

  return (
    <Box>
      <Button component={Link} to="/doctor/patients" startIcon={<MaterialIcon name="arrow_back" />} sx={{ mb: 3 }}>Back to My Patients</Button>
      <Typography component="h2" variant="h4" sx={{ fontWeight: 750, mb: 3 }}>Patient Details</Typography>
      {!validId ? <Alert severity="error">Invalid patient ID.</Alert> : isPending ? (
        <Stack spacing={3} role="status" aria-label="Loading patient details">
          <Skeleton variant="rounded" height={130} />
          <Skeleton variant="rounded" height={220} />
        </Stack>
      ) : isError ? (
        <Alert severity="error" action={status !== 404 && status !== 403 && status !== 401 && <Button color="inherit" disabled={isFetching} onClick={() => refetch()}>Try again</Button>}>
          {status === 404 ? 'Patient not found.' : status === 403 ? 'You do not have access to this patient.' : status === 401 ? 'Please sign in again.' : 'Unable to load patient details. Please try again.'}
        </Alert>
      ) : (
        <Stack spacing={3}>
          <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ xs: 'flex-start', sm: 'center' }}>
              <Avatar src={patient.profilePicture || undefined} alt={name || 'Patient'} sx={{ width: 64, height: 64, bgcolor: 'action.selected', color: 'primary.main' }}>{initials || '?'}</Avatar>
              {name && <Typography component="h3" variant="h5" sx={{ overflowWrap: 'anywhere', minWidth: 0, flex: 1 }}>{name}</Typography>}
              <Button variant="outlined" color="error" startIcon={<MaterialIcon name="person_remove" />}
                onClick={() => { request.reset(); setConfirmOpen(true); }} sx={{ borderRadius: 3, ml: { sm: 'auto' }, width: { xs: '100%', sm: 'auto' } }}>
                Remove patient
              </Button>
            </Stack>
          </Paper>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: 2, '&:empty': { display: 'none' } }}>
            {[['Age', patient.age, 'cake', 'years'], ['Height', patient.height, 'height', 'cm'], ['Weight', patient.weight, 'monitor_weight', 'kg']].filter(([, value]) => Number.isFinite(value)).map(([label, value, icon, unit]) => (
              <Paper key={label} variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
                <MaterialIcon name={icon} sx={{ color: 'primary.main' }} />
                <Typography color="text.secondary" sx={{ mt: 1 }}>{label}</Typography>
                <Typography variant="h5"> {`${value} ${unit}`}</Typography>
              </Paper>
            ))}
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 3, '&:empty': { display: 'none' } }}>
            {[
              ['Personal Information', [['Full name', patient.fullName], ['Gender', patient.gender === 1 ? 'Male' : patient.gender === 0 ? 'Female' : null], ['Date of birth', birthday], ['City', patient.city]]],
              ['Contact Information', [['Email address', patient.email], ['Phone number', patient.phoneNumber]]],
            ].map(([heading, fields]) => [heading, fields.filter(([, value]) => value != null && (typeof value !== 'string' || value.trim() !== ''))]).filter(([, fields]) => fields.length > 0).map(([heading, fields]) => (
              <Paper key={heading} variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
                <Typography component="h3" variant="h6" sx={{ mb: 2 }}>{heading}</Typography>
                <Stack component="dl" spacing={2} sx={{ m: 0 }}>
                  {fields.map(([label, value]) => (
                    <Box key={label}>
                      <Typography component="dt" variant="body2" color="text.secondary">{label}</Typography>
                      <Typography component="dd" sx={{ m: 0, overflowWrap: 'anywhere' }}>{typeof value === 'boolean' ? String(value) : value}</Typography>
                    </Box>
                  ))}
                </Stack>
              </Paper>
            ))}
          </Box>
          {/* From lg up: readings and the AI analysis side by side. */}
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' }, gap: 3, alignItems: 'start' }}>
          <ReadingHistory query={readings} readOnly title="Readings" emptyText="No readings yet."
            errorText={loadErrorText(readings.error, 'Unable to load the readings. Please try again.')} />
          <PatientAnalysisSection patientId={patientId} />
          </Box>
          <Paper component="section" aria-labelledby="patient-medications-title" variant="outlined" sx={{ p: { xs: 3, md: 4 }, borderRadius: 3 }}>
            <Typography id="patient-medications-title" component="h3" variant="h6" sx={{ mb: 3 }}>Medications</Typography>
            {medications.isPending ? (
              <Stack spacing={3} role="status" aria-label="Loading medications">
                {[1, 2].map(row => <Box key={row}><Skeleton width="40%" height={28} /><Skeleton width="60%" /></Box>)}
              </Stack>
            ) : medications.isError ? (
              <Alert severity="error" action={
                <Button color="inherit" disabled={medications.isFetching} onClick={() => medications.refetch()}>Try again</Button>
              }>
                {loadErrorText(medications.error, 'Unable to load the medications. Please try again.')}
              </Alert>
            ) : medications.data.length === 0 ? (
              <Typography color="text.secondary">No medications yet.</Typography>
            ) : (
              <Stack spacing={3}>
                {medications.data.map((medication, index) => {
                  const addedOn = formatMedicationCreatedAt(medication.createdAt);
                  return (
                  <Box key={medication.id} className="stagger-item" style={{ '--stagger-index': index }} sx={{ overflowWrap: 'anywhere' }}>
                    <Typography component="h4" variant="subtitle1" sx={{ fontWeight: 600 }}>{medication.name}</Typography>
                    <Typography color="text.secondary">Dosage: {medication.dosage}</Typography>
                    <Typography color="text.secondary">Frequency: {medication.frequency}</Typography>
                    {addedOn && <Typography component="p" variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>Added on: {addedOn}</Typography>}
                  </Box>
                  );
                })}
              </Stack>
            )}
          </Paper>
        </Stack>
      )}
      <Dialog open={confirmOpen} onClose={closeDialog} fullWidth maxWidth="sm"
        aria-labelledby="remove-patient-title" slotProps={{ paper: { sx: { borderRadius: 4 } } }}>
        <DialogTitle id="remove-patient-title">Remove patient</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {request.isError && <TemporaryAlert key={request.submittedAt} severity="error">
              {typeof backendMessage === 'string' && backendMessage.trim() ? backendMessage : 'Failed to remove the patient. Please try again.'}
            </TemporaryAlert>}
            <DialogContentText>
              Are you sure you want to remove {name || 'this patient'} from your patients?
            </DialogContentText>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3, gap: 1 }}>
          <Button disabled={request.isPending} onClick={closeDialog} sx={{ borderRadius: 3 }}>Cancel</Button>
          <Button variant="contained" color="error" disabled={request.isPending} onClick={handleRemovePatient}
            startIcon={request.isPending ? <CircularProgress size={18} color="inherit" /> : undefined} sx={{ borderRadius: 3 }}>
            {request.isPending ? 'Removing...' : 'Remove patient'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
