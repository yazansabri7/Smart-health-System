import { useRef, useState } from 'react';
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Paper, Skeleton, Stack, TextField, Typography, useMediaQuery } from '@mui/material';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import TemporaryAlert from '../../components/layout/TemporaryAlert.jsx';
import MaterialIcon from '../../components/layout/MaterialIcon';
import ProfilePictureControls from '../doctors/ProfilePictureControls.jsx';
import useAdminProfile from '../../hooks/useAdminProfile.js';
import useUpdateAdminProfile from '../../hooks/useUpdateAdminProfile.js';
import useAuth from '../../auth/useAuth.js';
import { doctorProfileSchema } from '../../validations/doctorProfileSchema.js';

function EditAdminProfileDialog({ profile, onClose, onUpdated }) {
  const fullScreen = useMediaQuery(theme => theme.breakpoints.down('sm'));
  const request = useUpdateAdminProfile();
  const saving = useRef(false);
  const { register, handleSubmit, formState: { errors, isDirty } } = useForm({
    resolver: yupResolver(doctorProfileSchema),
    defaultValues: { fullName: profile.fullName ?? '', phoneNumber: profile.phoneNumber ?? '', city: profile.city ?? '' },
    mode: 'onBlur',
  });
  const pending = request.isPending;
  const backendMessage = request.error?.response?.data?.message || request.error?.message;

  function handleClose() {
    if (!pending) onClose();
  }

  async function handleSave(values) {
    if (saving.current) return;
    saving.current = true;
    try {
      const result = await request.mutateAsync(values);
      onUpdated(result?.message);
    } catch {
      // Keep the dialog and entered values available for retry.
    } finally {
      saving.current = false;
    }
  }

  return (
    <Dialog open fullScreen={fullScreen} onClose={handleClose} disableEscapeKeyDown={pending} fullWidth maxWidth="sm"
      aria-labelledby="edit-admin-profile-title" slotProps={{ paper: { sx: { borderRadius: 4 } } }}>
      <Box component="form" noValidate onSubmit={event => handleSubmit(handleSave)(event)} aria-busy={pending}>
        <DialogTitle id="edit-admin-profile-title">Edit Profile</DialogTitle>
        <DialogContent>
          <Stack spacing={3} sx={{ pt: 1 }}>
            {request.isError && <TemporaryAlert key={request.submittedAt} severity="error">
              {typeof backendMessage === 'string' && backendMessage.trim() ? backendMessage : 'Unable to update your profile. Please try again.'}
            </TemporaryAlert>}
            <TextField {...register('fullName')} label="Full Name" required fullWidth disabled={pending}
              error={!!errors.fullName} helperText={errors.fullName?.message} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }} />
            <TextField {...register('phoneNumber')} label="Phone Number" type="tel" fullWidth disabled={pending}
              error={!!errors.phoneNumber} helperText={errors.phoneNumber?.message} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }} />
            <TextField {...register('city')} label="City" fullWidth disabled={pending}
              error={!!errors.city} helperText={errors.city?.message} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }} />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3, gap: 1 }}>
          <Button type="button" onClick={handleClose} disabled={pending} sx={{ borderRadius: 3 }}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={!isDirty || pending}
            startIcon={pending ? <CircularProgress size={18} color="inherit" /> : undefined} sx={{ borderRadius: 3, minHeight: 44 }}>
            {pending ? 'Saving...' : 'Save Changes'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

function AdminProfileContent() {
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState(null);
  const { data: profile, isPending, isError, isFetching, refetch } = useAdminProfile();
  const name = profile?.fullName?.trim() || '';
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase();

  return (
    <Box>
      <Typography variant="overline" color="text.secondary">Admin workspace</Typography>
      <Typography component="h2" variant="h4" sx={{ fontWeight: 750, mt: 0.5, mb: 3 }}>Profile</Typography>
      {isPending ? <Stack spacing={3} role="status" aria-label="Loading admin profile"><Skeleton variant="rounded" height={130} /><Skeleton variant="rounded" height={220} /></Stack> : isError ? (
        <Alert severity="error" action={<Button color="inherit" disabled={isFetching} onClick={() => refetch()}>Try again</Button>}>
          Unable to load your profile. Please try again.
        </Alert>
      ) : (
        <Stack spacing={3}>
          {message && <TemporaryAlert key={message.id} onClose={() => setMessage(null)} severity="success">{message.text}</TemporaryAlert>}
          <Button variant="outlined" startIcon={<MaterialIcon name="edit" />} sx={{ alignSelf: 'flex-start', borderRadius: 3 }}
            onClick={() => { setMessage(null); setEditing(true); }}>Edit Profile</Button>
          {editing && <EditAdminProfileDialog profile={profile} onClose={() => setEditing(false)}
            onUpdated={text => { setEditing(false); setMessage({ id: Date.now(), text: text || 'Profile updated successfully.' }); }} />}
          <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 }, borderRadius: 3, borderTop: 4, borderTopColor: 'primary.main', backgroundImage: theme => `linear-gradient(110deg, ${theme.palette.action.selected}, ${theme.palette.background.paper})` }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
              <ProfilePictureControls role="Admin" picture={profile.profilePicture} name={name} initials={initials}
                onUpdated={() => setMessage({ id: Date.now(), text: 'Profile picture updated successfully.' })} />
              <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                {name && <Typography component="h3" variant="h5">{name}</Typography>}
                <Chip size="small" variant="outlined" color="secondary" sx={{ mt: 1 }} label="Administrator" />
              </Box>
            </Stack>
          </Paper>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 3 }}>
            {[
              ['Personal Information', [['Full Name', profile.fullName], ['Username', profile.userName], ['City', profile.city]]],
              ['Contact Information', [['Email', profile.email], ['Phone Number', profile.phoneNumber]]],
            ].map(([heading, fields]) => [heading, fields.filter(([, value]) => value != null && String(value).trim() !== '')]).filter(([, fields]) => fields.length > 0).map(([heading, fields]) => (
              <Paper key={heading} variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
                <Typography component="h3" variant="h6" sx={{ mb: 2 }}>{heading}</Typography>
                <Stack component="dl" spacing={2} sx={{ m: 0 }}>
                  {fields.map(([label, value]) => (
                    <Box key={label}>
                      <Typography component="dt" variant="body2" color="text.secondary">{label}</Typography>
                      <Typography component="dd" sx={{ m: 0, overflowWrap: 'anywhere' }}>{value}</Typography>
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

export default function AdminProfile() {
  const { version } = useAuth();
  return <AdminProfileContent key={version} />;
}
