import TemporaryAlert from '../../components/layout/TemporaryAlert.jsx';
import { useRef } from 'react';
import { Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, useMediaQuery } from '@mui/material';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { doctorProfileSchema } from '../../validations/doctorProfileSchema.js';
import useUpdateDoctorProfile from '../../hooks/useUpdateDoctorProfile.js';

export default function EditDoctorProfileDialog({ profile, onClose, onUpdated }) {
  const fullScreen = useMediaQuery(theme => theme.breakpoints.down('sm'));
  const request = useUpdateDoctorProfile();
  const saving = useRef(false);
  const { register, handleSubmit, formState: { errors, dirtyFields, isDirty, isSubmitting } } = useForm({
    resolver: yupResolver(doctorProfileSchema),
    defaultValues: { fullName: profile.fullName ?? '', phoneNumber: profile.phoneNumber ?? '', city: profile.city ?? '' },
    mode: 'onBlur',
  });
  const pending = request.isPending || isSubmitting;
  const backendMessage = request.error?.response?.data?.message || request.error?.message;

  function handleClose() {
    if (!saving.current && !pending) onClose();
  }

  async function handleSave(values) {
    if (saving.current || !isDirty) return;
    const data = {};
    for (const field of ['fullName', 'phoneNumber', 'city']) {
      if (dirtyFields[field]) {
        data[field] = field !== 'fullName' && values[field].trim() === '' ? null : values[field];
      }
    }
    if (Object.keys(data).length === 0) return;
    saving.current = true;
    try {
      await request.mutateAsync(data);
      onUpdated();
    } catch {
      // Keep the dialog and entered values available for retry.
    } finally {
      saving.current = false;
    }
  }

  return (
    <Dialog open fullScreen={fullScreen} onClose={handleClose} disableEscapeKeyDown={pending} fullWidth maxWidth="sm"
      aria-labelledby="edit-doctor-profile-title" slotProps={{ paper: { sx: { borderRadius: 4 } } }}>
      <Box component="form" noValidate onSubmit={event => handleSubmit(handleSave)(event)} aria-busy={pending}>
        <DialogTitle id="edit-doctor-profile-title">Edit Profile</DialogTitle>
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
          <Button onClick={handleClose} disabled={pending} sx={{ borderRadius: 3 }}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={!isDirty || pending}
            startIcon={pending ? <CircularProgress size={18} color="inherit" /> : undefined} sx={{ borderRadius: 3, minHeight: 44 }}>
            {pending ? 'Saving...' : 'Save Changes'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
