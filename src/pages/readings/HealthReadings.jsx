import TemporaryAlert from '../../components/layout/TemporaryAlert.jsx';
import { Box, Button, CircularProgress, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import MaterialIcon from '../../components/layout/MaterialIcon';
import useAddReading from '../../hooks/useAddReading.js';
import useMyReadings from '../../hooks/useMyReadings.js';
import ReadingHistory from './ReadingHistory.jsx';
import { readingSchema } from '../../validations/readingSchema.js';
import useAuth from '../../auth/useAuth.js';

const defaultValues = { readingType: 'pressure', systolic: '', diastolic: '', glucoseLevel: '' };
const fieldSx = {
  '& .MuiOutlinedInput-root': { borderRadius: 3 },
};

export default function HealthReadings() {
  const { version } = useAuth();
  const readings = useMyReadings();
  const request = useAddReading();
  const { register, control, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({
    resolver: yupResolver(readingSchema),
    defaultValues,
    mode: 'onBlur',
    shouldUnregister: true,
  });
  const readingType = useWatch({ control, name: 'readingType' });
  const pending = request.isPending || isSubmitting;
  const showPressure = readingType === 'pressure' || readingType === 'both';
  const showGlucose = readingType === 'glucose' || readingType === 'both';

  async function handleAddReading(data) {
    try {
      await request.mutateAsync(data);
      reset(defaultValues);
    } catch {
      // Mutation state displays the failure; keep the entered values for retry.
    }
  }

  return (
    <Box>
      <Typography variant="overline" color="text.secondary">Patient workspace</Typography>
      <Typography component="h2" variant="h4" sx={{ fontWeight: 750, mt: 0.5, mb: 1, fontSize: { xs: 24, sm: 28 } }}>
        Health Readings
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        Record your blood pressure, blood glucose, or both.
      </Typography>
      {/* From lg up: the form (sticky) on the left and the history on the right. */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(360px, 5fr) minmax(0, 7fr)' }, gap: 3, alignItems: 'start' }}>
      <Stack spacing={3} sx={{ minWidth: 0, position: { lg: 'sticky' }, top: { lg: 96 }, maxHeight: { lg: 'calc(100dvh - 112px)' }, overflowY: { lg: 'auto' } }}>
      <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 }, borderRadius: 3 }}>
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 3 }}>
          <Box sx={{ display: 'inline-flex', p: 1.5, borderRadius: 3, bgcolor: 'action.selected', color: 'primary.main' }}>
            <MaterialIcon name="monitor_heart" />
          </Box>
          <Typography component="h3" variant="h6">Add a reading</Typography>
        </Stack>
        <Stack component="form" noValidate onSubmit={handleSubmit(handleAddReading)} spacing={3} aria-busy={pending}>
          {request.isSuccess && <TemporaryAlert key={request.submittedAt} severity="success">Your reading has been saved successfully.</TemporaryAlert>}
          {request.isError && (
            <TemporaryAlert key={request.submittedAt} severity="error" role="alert">
              {request.error?.response
                ? 'Unable to save your reading. Please check your entries and try again.'
                : 'Unable to save your reading. Please try again or check your connection.'}
            </TemporaryAlert>
          )}
          <Controller
            name="readingType"
            control={control}
            render={({ field }) => (
              <TextField {...field} select label="Reading type" fullWidth disabled={pending}
                error={!!errors.readingType} helperText={errors.readingType?.message} sx={fieldSx}>
                <MenuItem value="pressure">Blood Pressure</MenuItem>
                <MenuItem value="glucose">Blood Glucose</MenuItem>
                <MenuItem value="both">Both</MenuItem>
              </TextField>
            )}
          />
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: showPressure ? '1fr 1fr' : '1fr' }, gap: 3 }}>
            {showPressure && (
              <>
                <TextField {...register('systolic')} label="Systolic" type="number" required fullWidth
                  disabled={pending} error={!!errors.systolic} helperText={errors.systolic?.message}
                  slotProps={{ htmlInput: { step: 1 } }} sx={fieldSx} />
                <TextField {...register('diastolic')} label="Diastolic" type="number" required fullWidth
                  disabled={pending} error={!!errors.diastolic} helperText={errors.diastolic?.message}
                  slotProps={{ htmlInput: { step: 1 } }} sx={fieldSx} />
              </>
            )}
            {showGlucose && (
              <TextField {...register('glucoseLevel')} label="Blood glucose (mg/dL)" type="number" required fullWidth
                disabled={pending} error={!!errors.glucoseLevel} helperText={errors.glucoseLevel?.message}
                slotProps={{ htmlInput: { step: 1 } }} sx={fieldSx} />
            )}
          </Box>
          <Button type="submit" variant="contained" disabled={pending}
            startIcon={pending ? <CircularProgress size={18} color="inherit" /> : <MaterialIcon name="add" />}
            sx={{ alignSelf: { xs: 'stretch', sm: 'flex-start' }, minHeight: 48, borderRadius: 3, px: 3 }}>
            {pending ? 'Saving...' : 'Save reading'}
          </Button>
        </Stack>
      </Paper>
      <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 2 }}>
          <Box sx={{ display: 'inline-flex', p: 1, borderRadius: 3, bgcolor: 'action.selected', color: 'primary.main' }}>
            <MaterialIcon name="info" />
          </Box>
          <Typography component="h3" variant="h6">Normal ranges</Typography>
        </Stack>
        <Stack spacing={1}>
          <Typography variant="body2"><strong>Blood pressure:</strong> normal is below 120/80 mmHg.</Typography>
          <Typography variant="body2"><strong>Blood glucose:</strong> normal is 70–140 mg/dL (fasting 70–99 mg/dL).</Typography>
        </Stack>
      </Paper>
      </Stack>
      <ReadingHistory key={version} query={readings} />
      </Box>
    </Box>
  );
}
