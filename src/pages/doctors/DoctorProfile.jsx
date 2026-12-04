import TemporaryAlert from '../../components/layout/TemporaryAlert.jsx';
import { Alert, Box, Button, Chip, CircularProgress, LinearProgress, Paper, Skeleton, Stack, Typography } from '@mui/material';
import ProfilePictureControls from './ProfilePictureControls.jsx';
import useDoctorProfile from '../../hooks/useDoctorProfile.js';
import useDownloadCertificate from '../../hooks/useDownloadCertificate.js';
import { useState } from 'react';
import useAuth from '../../auth/useAuth.js';
import EditDoctorProfileDialog from './EditDoctorProfileDialog.jsx';
import MaterialIcon from '../../components/layout/MaterialIcon';

function DoctorProfileContent() {
  const [editing, setEditing] = useState(false);
  const [updated, setUpdated] = useState(false);
  const [pictureUpdated, setPictureUpdated] = useState(false);
  const { data: profile, isPending, isError, isFetching, refetch } = useDoctorProfile();
  const certificate = useDownloadCertificate();
  const certificateMessage = certificate.error?.response?.data?.message || certificate.error?.message;
  const name = profile?.fullName?.trim() || '';
  const initials = name.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  const active = profile?.activePatientsCount;
  const maximum = profile?.maxPatients;
  const validActive = Number.isFinite(active) && active >= 0;
  const validMaximum = Number.isFinite(maximum) && maximum >= 0;
  const remaining = validActive && validMaximum ? Math.max(0, maximum - active) : null;
  const percentage = validActive && validMaximum && maximum > 0 ? Math.min(100, active / maximum * 100) : null;
  const datePart = profile?.dateOfBirth?.split('T')[0];
  const birthDate = datePart ? new Date(`${datePart}T00:00:00Z`) : null;
  const birthday = birthDate && !Number.isNaN(birthDate.getTime())
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' }).format(birthDate) : null;

  return (
    <Box>
      <Typography variant="overline" color="text.secondary">Doctor workspace</Typography>
      <Typography component="h2" variant="h4" sx={{ fontWeight: 750, mt: 0.5, mb: 3 }}>Profile</Typography>
      {isPending ? <Stack spacing={3} role="status" aria-label="Loading doctor profile"><Skeleton variant="rounded" height={130} /><Skeleton variant="rounded" height={220} /></Stack> : isError ? (
        <Alert severity="error" action={<Button color="inherit" disabled={isFetching} onClick={() => refetch()}>Try again</Button>}>
          Unable to load your profile. Please try again.
        </Alert>
      ) : (
        <Stack spacing={3}>
          {updated && <TemporaryAlert key={updated} onClose={() => setUpdated(false)} severity="success">Doctor profile updated successfully.</TemporaryAlert>}
          {pictureUpdated && <TemporaryAlert key={pictureUpdated} onClose={() => setPictureUpdated(false)} severity="success">Profile picture updated successfully.</TemporaryAlert>}
          <Button variant="outlined" startIcon={<MaterialIcon name="edit" />} sx={{ alignSelf: 'flex-start', borderRadius: 3 }}
            onClick={() => { setUpdated(false); setEditing(true); }}>Edit Profile</Button>
          {certificate.isError && <TemporaryAlert key={certificate.submittedAt} severity="error">
            {typeof certificateMessage === 'string' && certificateMessage.trim() ? certificateMessage : 'Unable to download your certificate. Please try again.'}
          </TemporaryAlert>}
          <Button variant="outlined" disabled={certificate.isPending} onClick={() => certificate.mutate()}
            startIcon={certificate.isPending ? <CircularProgress size={18} color="inherit" /> : <MaterialIcon name="download" />}
            sx={{ alignSelf: 'flex-start', borderRadius: 3 }}>
            {certificate.isPending ? 'Downloading...' : 'Download my certificate'}
          </Button>
          {editing && <EditDoctorProfileDialog profile={profile} onClose={() => setEditing(false)}
            onUpdated={() => { setEditing(false); setUpdated(Date.now()); }} />}
          <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 }, borderRadius: 3, borderTop: 4, borderTopColor: 'primary.main', backgroundImage: theme => `linear-gradient(110deg, ${theme.palette.action.selected}, ${theme.palette.background.paper})` }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
              <ProfilePictureControls picture={profile.profilePicture} name={name} initials={initials} onUpdated={() => setPictureUpdated(Date.now())} />
              <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                {name && <Typography component="h3" variant="h5">{name}</Typography>}
                {profile.specialization?.trim() && <Typography color="text.secondary">{profile.specialization}</Typography>}
                {typeof profile.isAvailable === 'boolean' && <Chip size="small" variant="outlined" sx={{ mt: 1 }} label={profile.isAvailable ? 'Available' : 'Unavailable'} />}
              </Box>
            </Stack>
          </Paper>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: 2, '&:empty': { display: 'none' } }}>
            {[['Active Patients', validActive ? active : null], ['Max Patients', validMaximum ? maximum : null], ['Remaining Capacity', remaining]].filter(([, value]) => value !== null).map(([label, value]) => (
              <Paper key={label} variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
                <Typography color="text.secondary">{label}</Typography>
                <Typography variant="h4" sx={{ mt: 1 }}>{value}</Typography>
              </Paper>
            ))}
          </Box>
          {percentage !== null && <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
            <Typography sx={{ mb: 2 }}>Patient capacity usage</Typography>
            <LinearProgress variant="determinate" value={percentage} aria-label="Patient capacity usage" sx={{ height: 8, borderRadius: 3 }} />
          </Paper>}
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 3, '&:empty': { display: 'none' } }}>
            {[
              ['Personal Information', [['Full Name', profile.fullName], ['Username', profile.userName], ['Specialization', profile.specialization], ['Gender', profile.gender === 1 ? 'Male' : profile.gender === 0 ? 'Female' : null], ['Date of Birth', birthday], ['City', profile.city]]],
              ['Contact Information', [['Email', profile.email], ['Phone Number', profile.phoneNumber]]],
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
        </Stack>
      )}
    </Box>
  );
}

export default function DoctorProfile() {
  const { version } = useAuth();
  return <DoctorProfileContent key={version} />;
}
