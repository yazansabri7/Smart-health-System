import { Alert, Avatar, Box, Button, CircularProgress, Paper, Stack, Typography } from '@mui/material';
import useMyPatients from '../../hooks/useMyPatients.js';

export default function MyPatients() {
  const { data: patients = [], isPending, isError, isFetching, refetch } = useMyPatients();
  return (
    <Box>
      <Typography variant="overline" color="text.secondary">Doctor workspace</Typography>
      <Typography component="h2" variant="h4" sx={{ fontWeight: 750, mt: 0.5, mb: 1, fontSize: { xs: 26, sm: 32 } }}>My Patients</Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>Patients connected to your care team.</Typography>
      <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 }, borderRadius: 4 }}>
        {isPending ? <CircularProgress size={24} aria-label="Loading patients" /> : isError ? (
          <Alert severity="error" action={<Button color="inherit" disabled={isFetching} onClick={() => refetch()}>Try again</Button>}>
            Unable to load your patients. Please try again.
          </Alert>
        ) : patients.length === 0 ? (
          <Typography color="text.secondary">No patients connected yet.</Typography>
        ) : (
          <Stack spacing={3}>
            {patients.map(patient => {
              const name = typeof patient.fullName === 'string' ? patient.fullName.trim() : '';
              const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase();
              return (
                <Stack key={patient.patientId} direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
                  <Avatar src={patient.profilePicture || undefined} alt={name || 'Patient'}
                    sx={{ width: 48, height: 48, bgcolor: 'action.selected', color: 'primary.main' }}>{initials || '?'}</Avatar>
                  <Typography component="h3" variant="h6" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                    {name || 'Patient'}
                  </Typography>
                </Stack>
              );
            })}
          </Stack>
        )}
      </Paper>
    </Box>
  );
}
