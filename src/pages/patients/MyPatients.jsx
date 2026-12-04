import TemporaryAlert from '../../components/layout/TemporaryAlert.jsx';
import { useState } from 'react';
import { Alert, Avatar, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Skeleton, Paper, Stack, Typography } from '@mui/material';
import { Link, useLocation } from 'react-router-dom';
import MaterialIcon from '../../components/layout/MaterialIcon';
import useMyPatients from '../../hooks/useMyPatients.js';
import useRemovePatient from '../../hooks/useRemovePatient.js';
import CareIllustration from '../../components/layout/CareIllustration.jsx';

export default function MyPatients() {
  const { data: patients = [], isPending, isError, isFetching, refetch } = useMyPatients();
  const request = useRemovePatient();
  const location = useLocation();
  const [patientToRemove, setPatientToRemove] = useState(null);
  const backendMessage = request.error?.response?.data?.message || request.error?.message;

  async function handleRemovePatient() {
    try {
      await request.mutateAsync(patientToRemove.patientId);
      setPatientToRemove(null);
    } catch {
      // The mutation error is displayed in the dialog; allow the doctor to retry.
    }
  }

  function closeDialog() {
    if (request.isPending) return;
    setPatientToRemove(null);
  }

  return (
    <Box>
      <Typography variant="overline" color="text.secondary">Doctor workspace</Typography>
      <Typography component="h2" variant="h4" sx={{ fontWeight: 750, mt: 0.5, mb: 1, fontSize: { xs: 24, sm: 28 } }}>My Patients</Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>Patients connected to your care team.{!isPending && !isError && ` ${patients.length} connected`}</Typography>
      {request.isSuccess && <TemporaryAlert key={request.submittedAt} severity="success" sx={{ mb: 3 }}>{request.data?.message || 'Patient removed successfully.'}</TemporaryAlert>}
      {!request.isSuccess && location.state?.message && <TemporaryAlert key={location.key} severity="success" sx={{ mb: 3 }}>{location.state.message}</TemporaryAlert>}
      <Box>
        {isPending ? <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))', gap: 2 }} aria-label="Loading patients">{[1,2,3].map(row => <Skeleton key={row} variant="rounded" height={220} />)}</Box> : isError ? (
          <Alert severity="error" action={<Button color="inherit" disabled={isFetching} onClick={() => refetch()}>Try again</Button>}>
            Unable to load your patients. Please try again.
          </Alert>
        ) : patients.length === 0 ? (
          <Stack alignItems="center" sx={{ py: 4, color: 'primary.main' }}><CareIllustration sx={{ maxWidth: 240 }} /><Typography color="text.secondary">No patients connected yet.</Typography></Stack>
        ) : (
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))', gap: 2 }}>
            {patients.map((patient, index) => {
              const name = typeof patient.fullName === 'string' ? patient.fullName.trim() : '';
              const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase();
              return (
                <Stack key={patient.patientId} component={Paper} variant="outlined" spacing={2} alignItems="flex-start" className="stagger-item" style={{ '--stagger-index': index }}
                  sx={{ position: 'relative', p: 3, borderRadius: 3, transition: 'border-color 180ms, box-shadow 180ms',
                    '&:hover': { bgcolor: 'action.hover', borderColor: 'primary.main' } }}>
                  <Avatar src={patient.profilePicture || undefined} alt={name || 'Patient'}
                    sx={{ width: 64, height: 64, bgcolor: 'action.selected', color: 'primary.main' }}>{initials || '?'}</Avatar>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography component="h3" variant="h6" sx={{ overflowWrap: 'anywhere' }}>
                    {name || 'Patient'}
                  </Typography>
                  <Typography variant="caption" color="primary.main" sx={{ display: 'block', mt: 1 }}>Connected Patient</Typography>
                  </Box>
                  <Button component={Link} to={`/doctor/patients/${patient.patientId}`} variant="text" fullWidth
                    aria-label={`View details for ${name || 'patient'}`} endIcon={<MaterialIcon name="arrow_forward" />}
                    sx={{ borderRadius: 3, whiteSpace: 'nowrap', '&::after': { content: '""', position: 'absolute', inset: 0, borderRadius: 3 } }}>
                    View Details
                  </Button>
                  <Button variant="outlined" color="error" fullWidth aria-label={`Remove ${name || 'patient'}`}
                    startIcon={<MaterialIcon name="person_remove" />}
                    onClick={() => { request.reset(); setPatientToRemove(patient); }}
                    sx={{ position: 'relative', zIndex: 1, borderRadius: 3 }}>
                    Remove patient
                  </Button>
                </Stack>
              );
            })}
          </Box>
        )}
      </Box>
      <Dialog open={patientToRemove !== null} onClose={closeDialog} fullWidth maxWidth="sm"
        aria-labelledby="remove-patient-title" slotProps={{ paper: { sx: { borderRadius: 4 } } }}>
        <DialogTitle id="remove-patient-title">Remove patient</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {request.isError && <TemporaryAlert key={request.submittedAt} severity="error">
              {typeof backendMessage === 'string' && backendMessage.trim() ? backendMessage : 'Failed to remove the patient. Please try again.'}
            </TemporaryAlert>}
            <DialogContentText>
              Are you sure you want to remove {patientToRemove?.fullName?.trim() || 'this patient'} from your patients?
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
