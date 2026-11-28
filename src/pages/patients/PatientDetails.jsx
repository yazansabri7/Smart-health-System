import { Alert, Avatar, Box, Button, CircularProgress, Paper, Stack, Typography } from '@mui/material';
import { Link, useParams } from 'react-router-dom';
import MaterialIcon from '../../components/layout/MaterialIcon';
import usePatientDetails from '../../hooks/usePatientDetails.js';

export default function PatientDetails() {
  const { patientId: routeId } = useParams();
  const patientId = /^[1-9]\d*$/.test(routeId || '') ? Number(routeId) : NaN;
  const validId = Number.isSafeInteger(patientId) && patientId > 0;
  const { data: patient, isPending, isError, error, refetch, isFetching } = usePatientDetails(patientId);
  const name = patient?.fullName?.trim() || 'Patient';
  const initials = name.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  const birthDate = patient?.dateOfBirth ? new Date(patient.dateOfBirth) : null;
  const birthday = birthDate && !Number.isNaN(birthDate.getTime())
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(birthDate) : 'Not provided';
  const status = error?.response?.status;

  return (
    <Box>
      <Button component={Link} to="/doctor/patients" startIcon={<MaterialIcon name="arrow_back" />} sx={{ mb: 3 }}>Back to My Patients</Button>
      <Typography component="h2" variant="h4" sx={{ fontWeight: 750, mb: 3 }}>Patient Details</Typography>
      {!validId ? <Alert severity="error">Invalid patient ID.</Alert> : isPending ? (
        <CircularProgress size={24} aria-label="Loading patient details" />
      ) : isError ? (
        <Alert severity="error" action={status !== 404 && status !== 403 && status !== 401 && <Button color="inherit" disabled={isFetching} onClick={() => refetch()}>Try again</Button>}>
          {status === 404 ? 'Patient not found.' : status === 403 ? 'You do not have access to this patient.' : status === 401 ? 'Please sign in again.' : 'Unable to load patient details. Please try again.'}
        </Alert>
      ) : (
        <Stack spacing={3}>
          <Paper variant="outlined" sx={{ p: 3, borderRadius: 4 }}>
            <Stack direction="row" spacing={2} alignItems="center">
              <Avatar src={patient.profilePicture || undefined} alt={name} sx={{ width: 64, height: 64, bgcolor: 'action.selected', color: 'primary.main' }}>{initials}</Avatar>
              <Typography component="h3" variant="h5" sx={{ overflowWrap: 'anywhere', minWidth: 0 }}>{name}</Typography>
            </Stack>
          </Paper>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2 }}>
            {[['Age', patient.age, 'cake'], ['Height', patient.height, 'height'], ['Weight', patient.weight, 'monitor_weight']].map(([label, value, icon]) => (
              <Paper key={label} variant="outlined" sx={{ p: 3, borderRadius: 4 }}>
                <MaterialIcon name={icon} sx={{ color: 'primary.main' }} />
                <Typography color="text.secondary" sx={{ mt: 1 }}>{label}</Typography>
                <Typography variant="h5">{value ?? 'Not provided'}</Typography>
              </Paper>
            ))}
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 3 }}>
            {[
              ['Personal Information', [['Full name', patient.fullName], ['Gender', patient.gender === 1 ? 'Male' : patient.gender == null ? 'Not provided' : 'Unknown'], ['Date of birth', birthday], ['City', patient.city]]],
              ['Contact Information', [['Email address', patient.email], ['Phone number', patient.phoneNumber]]],
            ].map(([heading, fields]) => (
              <Paper key={heading} variant="outlined" sx={{ p: 3, borderRadius: 4 }}>
                <Typography component="h3" variant="h6" sx={{ mb: 2 }}>{heading}</Typography>
                <Stack component="dl" spacing={2} sx={{ m: 0 }}>
                  {fields.map(([label, value]) => (
                    <Box key={label}>
                      <Typography component="dt" variant="body2" color="text.secondary">{label}</Typography>
                      <Typography component="dd" sx={{ m: 0, overflowWrap: 'anywhere' }}>{typeof value === 'string' && value.trim() ? value : 'Not provided'}</Typography>
                    </Box>
                  ))}
                </Stack>
              </Paper>
            ))}
          </Box>
        </Stack>
      )}
    </Box>
  );
}
