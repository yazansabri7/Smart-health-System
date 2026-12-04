import TemporaryAlert from '../../components/layout/TemporaryAlert.jsx';
import { useRef } from 'react';
import { Alert, Avatar, Box, Button, Chip, CircularProgress, Paper, Skeleton, Stack, Typography } from '@mui/material';
import CareIllustration from '../../components/layout/CareIllustration.jsx';
import MaterialIcon from '../../components/layout/MaterialIcon';
import useAvailableDoctors from '../../hooks/useAvailableDoctors.js';
import useAddDoctor from '../../hooks/useAddDoctor.js';
import useAuth from '../../auth/useAuth.js';
import useChats from '../../hooks/useChats.js';

function AvailableDoctorsContent() {
  const { data: doctors = [], isPending, isError, error, refetch, isFetching } = useAvailableDoctors();
  const request = useAddDoctor();
  const connections = useChats('Patient');
  // Historical chats remain in the response; only active chats represent connections.
  const validConnections = (connections.data || []).every(chat =>
    Number.isSafeInteger(chat?.doctorId) && chat.doctorId > 0 && typeof chat.isActive === 'boolean');
  const connectedDoctorIds = new Set((connections.data || []).filter(chat => chat?.isActive === true).map(chat => chat.doctorId));
  const connectionStateReady = connections.isSuccess && !connections.isFetching && validConnections;
  const adding = useRef(false);
  const backendMessage = request.error?.response?.data?.message || request.error?.message;

  async function handleAddDoctor(doctorId) {
    if (adding.current || !connectionStateReady || connectedDoctorIds.has(doctorId)) return;
    adding.current = true;
    try {
      await request.mutateAsync(doctorId);
    } catch {
      // The mutation error is displayed below; allow the patient to retry.
    } finally {
      adding.current = false;
    }
  }

  return (
    <Box>
      <Typography variant="overline" color="text.secondary">Patient workspace</Typography>
      <Typography component="h2" variant="h4" sx={{ fontWeight: 750, mt: 0.5, mb: 1, fontSize: { xs: 24, sm: 28 } }}>
        Available Doctors
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>Choose a doctor to add to your care team.</Typography>
      <Box>
        <Stack spacing={3}>
          {(connections.isError || !validConnections) && <Alert severity="error" action={
            <Button color="inherit" disabled={connections.isFetching} onClick={() => connections.refetch()}>Try again</Button>
          }>Unable to check doctor connections. Please try again.</Alert>}
          {connections.isPending && <Typography role="status" color="text.secondary">Checking your doctor connections...</Typography>}
          {request.isSuccess && <TemporaryAlert key={request.submittedAt} severity="success">Doctor added successfully.</TemporaryAlert>}
          {request.isError && <TemporaryAlert key={request.submittedAt} severity="error">
            {typeof backendMessage === 'string' && backendMessage.trim() ? backendMessage : 'Failed to add doctor. Please try again.'}
          </TemporaryAlert>}
          {isPending ? <Box aria-label="Loading available doctors" sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))', gap: 2 }}>{[1,2,3].map(row => <Skeleton key={row} variant="rounded" height={240} />)}</Box> : isError ? (
            <Alert severity="error" action={<Button color="inherit" disabled={isFetching} onClick={() => refetch()}>Try again</Button>}>
              {error?.response?.data?.message || error?.message || 'Unable to load available doctors.'}
            </Alert>
          ) : doctors.length === 0 ? (
            <Stack alignItems="center" sx={{ py: 4, color: 'primary.main' }}><CareIllustration sx={{ maxWidth: 240 }} /><Typography color="text.secondary">No doctors available yet.</Typography></Stack>
          ) : <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))', gap: 2 }}>{doctors.map((doctor, index) => (
            <Stack component={Paper} variant="outlined" key={doctor.id} spacing={2} className="stagger-item" style={{ '--stagger-index': index }} sx={{ p: 3, borderRadius: 3 }}>
              <Avatar src={doctor.profileImage || undefined} alt={doctor.doctorName || 'Doctor'}
                sx={{ bgcolor: 'action.selected', color: 'primary.main', width: 64, height: 64 }}>
                <MaterialIcon name="medical_services" />
              </Avatar>
              <Box sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                <Typography component="h3" variant="h6">{doctor.doctorName || 'Doctor'}</Typography>
                {doctor.specialization && <Typography color="text.secondary">{doctor.specialization}</Typography>}
                <Chip size="small" variant="outlined" sx={{ mt: 1 }} color={connectedDoctorIds.has(doctor.id) ? 'success' : 'default'}
                  label={connectedDoctorIds.has(doctor.id) ? 'Connected' : !connectionStateReady ? 'Connection status unavailable' : doctor.isAvailable === true ? 'Available to add' : doctor.isAvailable === false ? 'Unavailable' : 'Availability not provided'} />
              </Box>
              <Button variant={connectedDoctorIds.has(doctor.id) ? 'outlined' : 'contained'} disabled={request.isPending || !connectionStateReady || connectedDoctorIds.has(doctor.id) || doctor.isAvailable !== true}
                aria-label={`Add doctor ${doctor.doctorName || ''}`}
                onClick={() => handleAddDoctor(doctor.id)}
                startIcon={connectedDoctorIds.has(doctor.id) ? <MaterialIcon name="check" /> : request.isPending && request.variables === doctor.id ? <CircularProgress size={18} color="inherit" /> : <MaterialIcon name="person_add" />}
                sx={{ borderRadius: 3, minHeight: 44 }}>
                {connectedDoctorIds.has(doctor.id) ? 'Already Connected' : request.isPending && request.variables === doctor.id ? 'Adding...' : 'Add Doctor'}
              </Button>
            </Stack>
          ))}</Box>}
        </Stack>
      </Box>
    </Box>
  );
}

export default function AvailableDoctors() {
  const { version } = useAuth();
  return <AvailableDoctorsContent key={version} />;
}
