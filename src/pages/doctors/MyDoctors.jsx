import TemporaryAlert from '../../components/layout/TemporaryAlert.jsx';
import { useState } from 'react';
import { Alert, Avatar, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Paper, Skeleton, Stack, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import CareIllustration from '../../components/layout/CareIllustration.jsx';
import MaterialIcon from '../../components/layout/MaterialIcon';
import useChats from '../../hooks/useChats.js';
import useRemoveDoctor from '../../hooks/useRemoveDoctor.js';
import useAuth from '../../auth/useAuth.js';

function MyDoctorsContent() {
  const { data: chats = [], isPending, isError, refetch, isFetching } = useChats('Patient');
  const request = useRemoveDoctor();
  const [doctorToRemove, setDoctorToRemove] = useState(null);
  const doctors = chats.filter(chat => chat?.isActive === true);
  const backendMessage = request.error?.response?.data?.message || request.error?.message;

  async function handleEndConnection() {
    try {
      await request.mutateAsync(doctorToRemove.doctorId);
      setDoctorToRemove(null);
    } catch {
      // The mutation error is displayed below; the dialog stays open for a retry.
    }
  }

  function closeDialog() {
    if (request.isPending) return;
    setDoctorToRemove(null);
  }

  return (
    <Box>
      <Typography variant="overline" color="text.secondary">Patient workspace</Typography>
      <Typography component="h2" variant="h4" sx={{ fontWeight: 750, mt: 0.5, mb: 1, fontSize: { xs: 24, sm: 28 } }}>
        My Doctors
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>Doctors connected to your care team.</Typography>
      <Box>
        <Stack spacing={3}>
          {request.isSuccess && <TemporaryAlert key={request.submittedAt} severity="success">
            {request.data?.message || 'Connection ended successfully.'}
          </TemporaryAlert>}
          {isPending ? <Box aria-label="Loading doctors" sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))', gap: 2 }}>{[1,2,3].map(row => <Skeleton key={row} variant="rounded" height={200} />)}</Box> : isError ? (
            <Alert severity="error" action={<Button color="inherit" disabled={isFetching} onClick={() => refetch()}>Try again</Button>}>
              Unable to load your doctors. Please try again.
            </Alert>
          ) : doctors.length === 0 ? (
            <Stack alignItems="center" spacing={2} sx={{ py: 4, color: 'primary.main' }}>
              <CareIllustration sx={{ maxWidth: 240 }} />
              <Typography color="text.secondary">You are not connected to any doctor yet.</Typography>
              <Button component={Link} to="/patient/available-doctors" variant="contained" sx={{ borderRadius: 3, minHeight: 44 }}>Find a doctor</Button>
            </Stack>
          ) : <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))', gap: 2 }}>{doctors.map(doctor => {
            const name = typeof doctor.fullName === 'string' ? doctor.fullName.trim() : '';
            const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase();
            return (
              <Stack component={Paper} variant="outlined" key={doctor.id} spacing={2} sx={{ p: 3, borderRadius: 3 }}>
                <Avatar src={doctor.otherPartyProfilePicture || undefined} alt={name || 'Doctor'}
                  sx={{ bgcolor: 'action.selected', color: 'primary.main', width: 64, height: 64 }}>
                  {initials || <MaterialIcon name="medical_services" />}
                </Avatar>
                <Box sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                  <Typography component="h3" variant="h6">{name || 'Doctor'}</Typography>
                </Box>
                <Button component={Link} to="/patient/messages" state={{ chatId: doctor.id }} variant="contained"
                  aria-label={`Message ${name || 'doctor'}`} startIcon={<MaterialIcon name="chat" />}
                  sx={{ borderRadius: 3, minHeight: 44 }}>
                  Message
                </Button>
                <Button variant="outlined" color="error" aria-label={`End connection with ${name || 'doctor'}`}
                  startIcon={<MaterialIcon name="person_remove" />}
                  onClick={() => { request.reset(); setDoctorToRemove(doctor); }}
                  sx={{ borderRadius: 3, minHeight: 44 }}>
                  End connection
                </Button>
              </Stack>
            );
          })}</Box>}
        </Stack>
      </Box>
      <Dialog open={doctorToRemove !== null} onClose={closeDialog} fullWidth maxWidth="sm"
        aria-labelledby="end-connection-title" slotProps={{ paper: { sx: { borderRadius: 4 } } }}>
        <DialogTitle id="end-connection-title">End connection</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {request.isError && <TemporaryAlert key={request.submittedAt} severity="error">
              {typeof backendMessage === 'string' && backendMessage.trim() ? backendMessage : 'Failed to end the connection. Please try again.'}
            </TemporaryAlert>}
            <DialogContentText>
              Are you sure you want to end your connection with {doctorToRemove?.fullName?.trim() || 'this doctor'}?
            </DialogContentText>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3, gap: 1 }}>
          <Button disabled={request.isPending} onClick={closeDialog} sx={{ borderRadius: 3 }}>Cancel</Button>
          <Button variant="contained" color="error" disabled={request.isPending} onClick={handleEndConnection}
            startIcon={request.isPending ? <CircularProgress size={18} color="inherit" /> : undefined} sx={{ borderRadius: 3 }}>
            {request.isPending ? 'Ending...' : 'End connection'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default function MyDoctors() {
  const { version } = useAuth();
  return <MyDoctorsContent key={version} />;
}
