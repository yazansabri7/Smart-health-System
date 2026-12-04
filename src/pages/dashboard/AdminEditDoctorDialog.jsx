import TemporaryAlert from '../../components/layout/TemporaryAlert.jsx';
import { useRef, useState } from 'react';
import { Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Stack, Switch, TextField, useMediaQuery } from '@mui/material';
import { Controller, useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { editDoctorSchema } from '../../validations/authSchemas.js';
import useUpdateAdminDoctor from '../../hooks/useUpdateAdminDoctor.js';
import { specializations } from './specializations.js';

export default function AdminEditDoctorDialog({ user, onClose, onUpdated }) {
  const fullScreen = useMediaQuery(theme => theme.breakpoints.down('sm'));
  const request = useUpdateAdminDoctor();
  const saving = useRef(false);
  const [error, setError] = useState('');
  const { register, control, handleSubmit, formState: { errors } } = useForm({
    resolver: yupResolver(editDoctorSchema),
    context: { activePatientsCount: user.activePatientsCount ?? 0 },
    defaultValues: { isAvailable: !!user.isAvailable, maxPatients: user.maxPatients ?? 1, specialization: user.specialization ?? '' },
    mode: 'onBlur',
  });
  const pending = request.isPending;
  // Keep the doctor's current specialization in the list even if it is not a standard one.
  const options = specializations.includes(user.specialization) || !user.specialization ? specializations : [user.specialization, ...specializations];

  function handleClose() {
    if (!pending) onClose();
  }

  async function handleSave(values) {
    if (saving.current) return;
    saving.current = true;
    setError('');
    try {
      const result = await request.mutateAsync({ doctorId: user.doctorId, ...values });
      onUpdated(result?.message || 'Doctor updated successfully.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to update the doctor. Please try again.');
    } finally {
      saving.current = false;
    }
  }

  return (
    <Dialog open fullScreen={fullScreen} onClose={handleClose} fullWidth maxWidth="sm" aria-labelledby="edit-admin-doctor-title" slotProps={{ paper: { sx: { borderRadius: 4 } } }}>
      <Box component="form" noValidate onSubmit={event => handleSubmit(handleSave)(event)} aria-busy={pending}>
        <DialogTitle id="edit-admin-doctor-title">Edit doctor</DialogTitle>
        <DialogContent>
          <Stack spacing={3} sx={{ pt: 1 }}>
            {error && <TemporaryAlert key={request.submittedAt} onClose={() => setError('')} severity="error">{error}</TemporaryAlert>}
            <Controller name="specialization" control={control} render={({ field }) => (
              <TextField {...field} select label="Specialization" required fullWidth disabled={pending}
                error={!!errors.specialization} helperText={errors.specialization?.message}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}>
                {options.map(item => <MenuItem key={item} value={item}>{item}</MenuItem>)}
              </TextField>
            )} />
            <TextField {...register('maxPatients')} label="Max patients" type="number" required fullWidth disabled={pending}
              slotProps={{ htmlInput: { min: 1, max: 200 } }} error={!!errors.maxPatients}
              helperText={errors.maxPatients?.message || `Currently ${user.activePatientsCount ?? 0} active patients.`}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }} />
            <Controller name="isAvailable" control={control} render={({ field }) => (
              <FormControlLabel label="Available for new patients" disabled={pending}
                control={<Switch checked={!!field.value} onChange={event => field.onChange(event.target.checked)} />} />
            )} />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3, gap: 1 }}>
          <Button type="button" onClick={handleClose} disabled={pending} sx={{ borderRadius: 3 }}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={pending}
            startIcon={pending ? <CircularProgress size={18} color="inherit" /> : undefined} sx={{ borderRadius: 3 }}>
            {pending ? 'Saving...' : 'Save Changes'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
