import TemporaryAlert from '../../components/layout/TemporaryAlert.jsx';
import { useRef } from 'react';
import { Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography, InputAdornment, useMediaQuery } from '@mui/material';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { patientProfileSchema } from '../../validations/patientProfileSchema.js';
import useUpdatePatientProfile from '../../hooks/useUpdatePatientProfile.js';

export default function EditPatientProfileDialog({ profile, onClose, onUpdated }) {
  const fullScreen = useMediaQuery(theme => theme.breakpoints.down('sm'));
  const request = useUpdatePatientProfile();
  const saving = useRef(false);
  const defaultValues = { fullName: profile.fullName ?? '', phoneNumber: profile.phoneNumber ?? '', city: profile.city ?? '', height: profile.height ?? '', weight: profile.weight ?? '' };
  const { register, handleSubmit, formState: { errors, dirtyFields, isDirty, isValid, isSubmitting } } = useForm({
    resolver: (values, context, options) => {
      // Match the form's initial values before normalization. Unchanged fields
      // are excluded from validation, including legacy missing information.
      const changedFields = Object.keys(defaultValues).filter(field => values[field] !== defaultValues[field]);
      return yupResolver(patientProfileSchema.pick(changedFields))(values, context, options);
    },
    defaultValues,
    mode: 'onChange',
  });
  const pending = request.isPending || isSubmitting;
  const backendMessage = request.error?.response?.data?.message || request.error?.message;

  function handleClose() {
    if (!saving.current && !pending) onClose();
  }

  async function handleSave(values) {
    if (saving.current || !isDirty) return;
    const data = {};
    for (const field of ['fullName', 'phoneNumber', 'city', 'height', 'weight']) {
      if (dirtyFields[field]) {
        data[field] = field === 'city' && values[field].trim() === '' ? null : values[field];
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
      aria-labelledby="edit-patient-profile-title" slotProps={{ paper: { sx: { borderRadius: 4 } } }}>
      <Box component="form" noValidate onSubmit={event => handleSubmit(handleSave)(event)} aria-busy={pending}>
        <DialogTitle id="edit-patient-profile-title">Edit Profile</DialogTitle>
        <DialogContent>
          <Stack spacing={3} sx={{ pt: 1 }}>
            {request.isError && <TemporaryAlert key={request.submittedAt} severity="error">
              {typeof backendMessage === 'string' && backendMessage.trim() ? backendMessage : 'Unable to update your profile. Please try again.'}
            </TemporaryAlert>}
            <Typography component="h3" variant="subtitle1">Personal Information</Typography>
            <TextField {...register('fullName')} label="Full Name" required fullWidth disabled={pending}
              error={!!errors.fullName} helperText={errors.fullName?.message} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }} />
            <TextField {...register('phoneNumber')} label="Phone Number" type="tel" required fullWidth disabled={pending}
              error={!!errors.phoneNumber} helperText={errors.phoneNumber?.message} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }} />
            <TextField {...register('city')} label="City" fullWidth disabled={pending}
              error={!!errors.city} helperText={errors.city?.message} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }} />
            <Typography component="h3" variant="subtitle1">Health Information</Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 3 }}>
              {['height', 'weight'].map(field => (
                <TextField key={field} {...register(field)} label={field === 'height' ? 'Height' : 'Weight'} type="number" required fullWidth disabled={pending}
                  error={!!errors[field]} helperText={errors[field]?.message}
                  slotProps={{ htmlInput: { step: 'any' }, input: { endAdornment: <InputAdornment position="end">{field === 'height' ? 'cm' : 'kg'}</InputAdornment> } }}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }} />
              ))}
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3, gap: 1 }}>
          <Button onClick={handleClose} disabled={pending} sx={{ borderRadius: 3 }}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={!isDirty || !isValid || pending}
            startIcon={pending ? <CircularProgress size={18} color="inherit" /> : undefined} sx={{ borderRadius: 3, minHeight: 44 }}>
            {pending ? 'Saving...' : 'Save Changes'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
