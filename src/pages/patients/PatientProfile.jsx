import TemporaryAlert from '../../components/layout/TemporaryAlert.jsx';
import { Alert, Box, Button, Chip, Paper, Skeleton, Stack, Typography } from '@mui/material';
import ProfilePictureControls from '../doctors/ProfilePictureControls.jsx';
import MaterialIcon from '../../components/layout/MaterialIcon';
import usePatientProfile from '../../hooks/usePatientProfile.js';
import { useState } from 'react';
import useAuth from '../../auth/useAuth.js';
import EditPatientProfileDialog from './EditPatientProfileDialog.jsx';

function PatientProfileContent() {
  const [editingProfile, setEditingProfile] = useState(null);
  const [updated, setUpdated] = useState(false);
  const [pictureUpdated, setPictureUpdated] = useState(false);
  const { data: profile, isPending, isError, isFetching, refetch } = usePatientProfile();
  const name = profile?.fullName?.trim() || '';
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  const datePart = profile?.dateOfBirth?.split('T')[0];
  const birthDate = datePart ? new Date(`${datePart}T00:00:00Z`) : null;
  const birthday = birthDate && !Number.isNaN(birthDate.getTime())
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' }).format(birthDate) : null;
  const health = [['Age', profile?.age, 'years', 'cake'], ['Height', profile?.height, 'cm', 'height'], ['Weight', profile?.weight, 'kg', 'monitor_weight']]
    .filter(([, value]) => Number.isFinite(value));
  const fields = [
    ['Full Name', profile?.fullName, 'person'], ['Username', profile?.userName, 'account_circle'],
    ['Email', profile?.email, 'mail'], ['Phone Number', profile?.phoneNumber, 'call'], ['City', profile?.city, 'location_on'],
    ['Date of Birth', birthday, 'calendar_month'], ['Gender', profile?.gender === 1 ? 'Male' : profile?.gender === 0 ? 'Female' : null, 'person'],
  ].filter(([, value]) => typeof value === 'string' && value.trim() !== '');

  return (
    <Box>
      <Typography variant="overline" color="text.secondary">Patient workspace</Typography>
      <Typography component="h2" variant="h4" sx={{ fontWeight: 750, mt: 0.5, mb: 3 }}>Profile</Typography>
      {isPending ? <Stack spacing={3} role="status" aria-label="Loading patient profile"><Skeleton variant="rounded" height={130} /><Skeleton variant="rounded" height={220} /></Stack> : isError ? (
        <Alert severity="error" action={<Button color="inherit" disabled={isFetching} onClick={() => refetch()}>Try again</Button>}>
          Unable to load your profile. Please try again.
        </Alert>
      ) : (
        <Stack spacing={3}>
          {updated && <TemporaryAlert key={updated} onClose={() => setUpdated(false)} severity="success">Patient profile updated successfully.</TemporaryAlert>}
          {pictureUpdated && <TemporaryAlert key={pictureUpdated} onClose={() => setPictureUpdated(false)} severity="success">Profile picture updated successfully.</TemporaryAlert>}
          <Button variant="outlined" startIcon={<MaterialIcon name="edit" />} sx={{ alignSelf: 'flex-start', borderRadius: 3 }}
            onClick={() => { setUpdated(false); setEditingProfile(profile); }}>Edit Profile</Button>
          {editingProfile && <EditPatientProfileDialog profile={editingProfile} onClose={() => setEditingProfile(null)}
            onUpdated={() => { setEditingProfile(null); setUpdated(Date.now()); }} />}
          <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 }, borderRadius: 3, borderTop: 4, borderTopColor: 'primary.main', backgroundImage: theme => `linear-gradient(110deg, ${theme.palette.action.selected}, ${theme.palette.background.paper})` }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
              <ProfilePictureControls role="Patient" picture={profile.profilePicture} name={name} initials={initials}
                onUpdated={() => setPictureUpdated(Date.now())} />
              <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                {name && <Typography component="h3" variant="h5">{name}</Typography>}
                <Chip label="Patient" size="small" variant="outlined" sx={{ mt: 1 }} />
              </Box>
            </Stack>
          </Paper>
          {health.length > 0 && <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: 2 }}>
            {health.map(([label, value, unit, icon]) => (
              <Paper key={label} variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
                <MaterialIcon name={icon} sx={{ color: 'primary.main' }} />
                <Typography color="text.secondary" sx={{ mt: 1 }}>{label}</Typography>
                <Typography variant="h5">{value} {unit}</Typography>
              </Paper>
            ))}
          </Box>}
          {fields.length > 0 && <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
            <Typography component="h3" variant="h6" sx={{ mb: 2 }}>Personal Information</Typography>
            <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: 3 }}>
              {fields.map(([label, value, icon]) => (
                <Box key={label} sx={{ minWidth: 0 }}>
                  <Stack component="dt" direction="row" spacing={1} alignItems="center" sx={{ color: 'text.secondary' }}>
                    <MaterialIcon name={icon} sx={{ fontSize: 18 }} /><Typography component="span" variant="body2">{label}</Typography>
                  </Stack>
                  <Typography component="dd" sx={{ m: 0, mt: 0.5, overflowWrap: 'anywhere' }}>{value}</Typography>
                </Box>
              ))}
            </Box>
          </Paper>}
        </Stack>
      )}
    </Box>
  );
}

export default function PatientProfile() {
  const { version } = useAuth();
  return <PatientProfileContent key={version} />;
}
