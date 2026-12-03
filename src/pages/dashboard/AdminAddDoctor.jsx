import TemporaryAlert from '../../components/layout/TemporaryAlert.jsx';
import { useState } from 'react';
import { Box, Button, CircularProgress, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { Link, useNavigate } from 'react-router-dom';
import MaterialIcon from '../../components/layout/MaterialIcon';
import useCreateDoctor from '../../hooks/useCreateDoctor.js';
import useAuth from '../../auth/useAuth.js';
import { addDoctorSchema } from '../../validations/authSchemas.js';
import { specializations } from './specializations.js';

const fieldSx = { '& .MuiOutlinedInput-root': { borderRadius: 3 } };

// The backend can answer with a list of messages (or an object of lists); show them all.
function getBackendErrors(error) {
  const errors = error.response?.data?.errors;
  const list = Array.isArray(errors) ? errors : errors && typeof errors === 'object' ? Object.values(errors).flat() : [];
  return list.filter(item => typeof item === 'string');
}

function AdminAddDoctorContent() {
  const navigate = useNavigate();
  const request = useCreateDoctor();
  const [serverError, setServerError] = useState(null);
  const { register, control, handleSubmit, setValue, formState: { errors } } = useForm({
    resolver: yupResolver(addDoctorSchema),
    defaultValues: {
      fullName: '', userName: '', email: '', password: '', phoneNumber: '', gender: '',
      dateOfBirth: '', city: '', specialization: '', certificate: null,
    },
    mode: 'onBlur',
  });
  const certificate = useWatch({ control, name: 'certificate' });
  const pending = request.isPending;

  function handleCertificateChange(event) {
    const selected = event.target.files?.[0];
    event.target.value = '';
    if (!selected) return;
    setValue('certificate', selected, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
  }

  async function handleAddDoctor(values) {
    setServerError(null);
    try {
      const result = await request.mutateAsync(values);
      navigate('/admin/doctors?tab=Approved', { state: { message: result?.message || 'The doctor was added. The doctor can log in immediately.' } });
    } catch (error) {
      setServerError({
        message: error.response?.data?.message || error.message || 'Unable to add the doctor. Please try again.',
        details: getBackendErrors(error),
      });
    }
  }

  return (
    <Box>
      <Typography variant="overline" color="text.secondary">Admin workspace</Typography>
      <Typography component="h2" variant="h4" sx={{ fontWeight: 750, mt: 0.5, mb: 1, fontSize: { xs: 24, sm: 28 } }}>Add doctor</Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>The doctor is approved right away and can log in immediately.</Typography>

      <Paper component="form" noValidate variant="outlined" onSubmit={handleSubmit(handleAddDoctor)} aria-busy={pending}
        sx={{ p: { xs: 2, sm: 4 }, borderRadius: 3, maxWidth: 800 }}>
        <Stack spacing={3}>
          {serverError && (
            <TemporaryAlert key={request.submittedAt} onClose={() => setServerError(null)} severity="error">
              {serverError.message}
              {serverError.details.length > 0 && (
                <Box component="ul" sx={{ m: 0, pl: 2 }}>
                  {serverError.details.map(detail => <li key={detail}>{detail}</li>)}
                </Box>
              )}
            </TemporaryAlert>
          )}
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' }, gap: 2 }}>
            <TextField {...register('fullName')} label="Full name" required disabled={pending} error={!!errors.fullName} helperText={errors.fullName?.message} sx={fieldSx} />
            <TextField {...register('userName')} label="Username" required disabled={pending} error={!!errors.userName} helperText={errors.userName?.message} sx={fieldSx} />
            <TextField {...register('email')} label="Email" type="email" required disabled={pending} error={!!errors.email} helperText={errors.email?.message} sx={fieldSx} />
            <TextField {...register('password')} label="Password" type="password" autoComplete="new-password" required disabled={pending} error={!!errors.password} helperText={errors.password?.message} sx={fieldSx} />
            <TextField {...register('phoneNumber')} label="Phone number" type="tel" required disabled={pending} error={!!errors.phoneNumber} helperText={errors.phoneNumber?.message} sx={fieldSx} />
            <Controller name="gender" control={control} render={({ field }) => (
              <TextField {...field} select label="Gender" required disabled={pending} error={!!errors.gender} helperText={errors.gender?.message} sx={fieldSx}>
                <MenuItem value="Male">Male</MenuItem>
                <MenuItem value="Female">Female</MenuItem>
              </TextField>
            )} />
            <TextField {...register('dateOfBirth')} label="Date of birth" type="date" required disabled={pending} error={!!errors.dateOfBirth} helperText={errors.dateOfBirth?.message}
              slotProps={{ inputLabel: { shrink: true } }} sx={fieldSx} />
            <TextField {...register('city')} label="City" required disabled={pending} error={!!errors.city} helperText={errors.city?.message} sx={fieldSx} />
            <Controller name="specialization" control={control} render={({ field }) => (
              <TextField {...field} select label="Specialization" required disabled={pending} error={!!errors.specialization} helperText={errors.specialization?.message} sx={fieldSx}>
                {specializations.map(item => <MenuItem key={item} value={item}>{item}</MenuItem>)}
              </TextField>
            )} />
          </Box>

          <Stack spacing={1}>
            <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minWidth: 0 }}>
              <Button component="label" variant="outlined" disabled={pending} startIcon={<MaterialIcon name="upload_file" />} sx={{ flexShrink: 0, borderRadius: 3 }}>
                Certificate (optional)
                <input type="file" aria-label="Upload certificate" disabled={pending} onChange={handleCertificateChange}
                  style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' }} />
              </Button>
              <Typography variant="body2" color="text.secondary" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                {certificate ? `${certificate.name} (${(certificate.size / 1024 / 1024).toFixed(2)} MB)` : 'No file selected'}
              </Typography>
            </Stack>
            {errors.certificate && <Typography variant="caption" color="error">{errors.certificate.message}</Typography>}
          </Stack>

          <Stack direction="row" spacing={1} justifyContent="flex-end">
            <Button component={Link} to="/admin/doctors" disabled={pending} sx={{ borderRadius: 3 }}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={pending}
              startIcon={pending ? <CircularProgress size={18} color="inherit" /> : undefined} sx={{ borderRadius: 3 }}>
              {pending ? 'Adding...' : 'Add doctor'}
            </Button>
          </Stack>
        </Stack>
      </Paper>
    </Box>
  );
}

export default function AdminAddDoctor() {
  const { version } = useAuth();
  return <AdminAddDoctorContent key={version} />;
}
