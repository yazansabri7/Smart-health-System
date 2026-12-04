import TemporaryAlert from '../../components/layout/TemporaryAlert.jsx';
import { useState } from 'react';
import { Alert, Avatar, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Grow, Paper, Skeleton, Stack, Tab, Tabs, TextField, Typography, useMediaQuery } from '@mui/material';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { yupResolver } from '@hookform/resolvers/yup';
import CareIllustration from '../../components/layout/CareIllustration.jsx';
import MaterialIcon from '../../components/layout/MaterialIcon';
import useAdminDoctors from '../../hooks/useAdminDoctors.js';
import useApproveDoctor from '../../hooks/useApproveDoctor.js';
import useRejectDoctor from '../../hooks/useRejectDoctor.js';
import useDownloadDoctorCertificate from '../../hooks/useDownloadDoctorCertificate.js';
import useAuth from '../../auth/useAuth.js';
import { rejectDoctorSchema } from '../../validations/authSchemas.js';

const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const tabs = ['Pending', 'Approved', 'Rejected'];
const emptyTexts = {
  Pending: 'No doctors waiting for approval 🎉',
  Approved: 'No approved doctors yet.',
  Rejected: 'No rejected doctors.',
};

function getMessage(error, fallback) {
  const message = error?.response?.data?.message || error?.message;
  return typeof message === 'string' && message.trim() ? message : fallback;
}

function DoctorApprovalsContent() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  // /admin/doctors?tab=Approved opens that tab first.
  const [status, setStatus] = useState(tabs.includes(searchParams.get('tab')) ? searchParams.get('tab') : 'Pending');
  const [doctorToApprove, setDoctorToApprove] = useState(null);
  const [doctorToReject, setDoctorToReject] = useState(null);
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const fullScreen = useMediaQuery(theme => theme.breakpoints.down('sm'));
  const doctors = useAdminDoctors(status);
  const approve = useApproveDoctor();
  const reject = useRejectDoctor();
  const download = useDownloadDoctorCertificate();
  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: yupResolver(rejectDoctorSchema),
    defaultValues: { reason: '' },
    mode: 'onBlur',
  });
  const successMessage = approve.isSuccess ? approve.data?.message || 'Doctor approved successfully.'
    : reject.isSuccess ? reject.data?.message || 'Doctor rejected successfully.' : null;

  async function handleApprove() {
    try {
      await approve.mutateAsync(doctorToApprove.doctorId);
      setDoctorToApprove(null);
    } catch {
      // The error is displayed in the dialog; allow the admin to retry.
    }
  }

  async function handleReject(data) {
    try {
      await reject.mutateAsync({ doctorId: doctorToReject.doctorId, reason: data.reason });
      setDoctorToReject(null);
    } catch {
      // The error is displayed in the dialog; the reason stays for a retry.
    }
  }

  function openApprove(doctor) {
    approve.reset();
    reject.reset();
    setDoctorToApprove(doctor);
  }

  function openReject(doctor) {
    approve.reset();
    reject.reset();
    reset({ reason: '' });
    setDoctorToReject(doctor);
  }

  function closeDialogs() {
    if (approve.isPending || reject.isPending) return;
    setDoctorToApprove(null);
    setDoctorToReject(null);
  }

  return (
    <Box>
      <Typography variant="overline" color="text.secondary">Admin workspace</Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} justifyContent="space-between" alignItems={{ sm: 'flex-end' }} sx={{ mb: 3 }}>
        <Box>
          <Typography component="h2" variant="h4" sx={{ fontWeight: 750, mt: 0.5, mb: 1, fontSize: { xs: 24, sm: 28 } }}>
            Doctor approvals
          </Typography>
          <Typography color="text.secondary">Review the certificate of each doctor before the account is activated.</Typography>
        </Box>
        <Button component={Link} to="/admin/doctors/new" variant="contained" startIcon={<MaterialIcon name="person_add" />} sx={{ borderRadius: 3, alignSelf: { xs: 'flex-start', sm: 'auto' } }}>
          Add doctor
        </Button>
      </Stack>
      <Stack spacing={3}>
        {location.state?.message && <TemporaryAlert key={location.key} severity="success">{location.state.message}</TemporaryAlert>}
        {successMessage && <TemporaryAlert key={`${approve.submittedAt}-${reject.submittedAt}`} severity="success">{successMessage}</TemporaryAlert>}
        {download.isError && <TemporaryAlert key={download.submittedAt} severity="error">
          {getMessage(download.error, 'Unable to download the certificate. Please try again.')}
        </TemporaryAlert>}
        <Tabs value={status} onChange={(_event, value) => setStatus(value)} variant="scrollable" scrollButtons="auto" aria-label="Doctor status">
          {tabs.map(tab => <Tab key={tab} value={tab} label={tab} />)}
        </Tabs>
        {doctors.isPending ? (
          <Box aria-label="Loading doctors" sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))', gap: 2 }}>
            {[1, 2, 3].map(row => <Skeleton key={row} variant="rounded" height={260} />)}
          </Box>
        ) : doctors.isError ? (
          <Alert severity="error" action={<Button color="inherit" disabled={doctors.isFetching} onClick={() => doctors.refetch()}>Try again</Button>}>
            {getMessage(doctors.error, 'Unable to load the doctors. Please try again.')}
          </Alert>
        ) : doctors.data.length === 0 ? (
          <Stack alignItems="center" sx={{ py: 4, color: 'primary.main' }}>
            <CareIllustration sx={{ maxWidth: 240 }} />
            <Typography color="text.secondary">{emptyTexts[status]}</Typography>
          </Stack>
        ) : (
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))', gap: 2 }}>
            {doctors.data.map((doctor, index) => {
              const name = doctor.fullName?.trim() || '';
              const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase();
              return (
                <Grow in key={doctor.doctorId} timeout={reduced ? 0 : 500} style={{ transformOrigin: '0 0 0', transitionDelay: reduced ? '0ms' : `${Math.min(index, 6) * 60}ms` }}>
                  <Stack component={Paper} variant="outlined" spacing={2} sx={{ p: 3, borderRadius: 3, minWidth: 0 }}>
                    <Stack direction="row" spacing={2} alignItems="center">
                      <Avatar src={doctor.profilePicture || undefined} alt={name || 'Doctor'} sx={{ width: 56, height: 56, bgcolor: 'action.selected', color: 'primary.main' }}>
                        {initials || <MaterialIcon name="medical_services" />}
                      </Avatar>
                      <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                        <Typography component="h3" variant="h6">{name || 'Doctor'}</Typography>
                        {doctor.specialization && <Chip size="small" variant="outlined" label={doctor.specialization} />}
                      </Box>
                    </Stack>
                    <Stack spacing={0.5} sx={{ overflowWrap: 'anywhere' }}>
                      {doctor.email && <Typography variant="body2" color="text.secondary">{doctor.email}</Typography>}
                      {doctor.phoneNumber && <Typography variant="body2" color="text.secondary">{doctor.phoneNumber}</Typography>}
                      <Typography variant="body2" color="text.secondary">Registered {dateFormatter.format(new Date(doctor.registeredAt))}</Typography>
                    </Stack>
                    {doctor.reviewedAt && (
                      <Typography variant="body2" color="text.secondary">
                        Reviewed by {doctor.reviewedByName || 'an admin'} on {dateFormatter.format(new Date(doctor.reviewedAt))}
                      </Typography>
                    )}
                    {doctor.rejectionReason && <Alert severity="warning" icon={false}>{doctor.rejectionReason}</Alert>}
                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 'auto' }}>
                      {doctor.hasCertificate && (
                        <Button size="small" variant="outlined" disabled={download.isPending}
                          startIcon={download.isPending && download.variables === doctor.doctorId ? <CircularProgress size={16} color="inherit" /> : <MaterialIcon name="download" />}
                          onClick={() => download.mutate(doctor.doctorId)} sx={{ borderRadius: 3 }}>
                          Download certificate
                        </Button>
                      )}
                      {status !== 'Approved' && (
                        <Button size="small" variant="contained" startIcon={<MaterialIcon name="check" />}
                          aria-label={`Approve ${name || 'doctor'}`} onClick={() => openApprove(doctor)} sx={{ borderRadius: 3 }}>
                          Approve
                        </Button>
                      )}
                      {status !== 'Rejected' && (
                        <Button size="small" variant="outlined" color="error" startIcon={<MaterialIcon name="close" />}
                          aria-label={`Reject ${name || 'doctor'}`} onClick={() => openReject(doctor)} sx={{ borderRadius: 3 }}>
                          Reject
                        </Button>
                      )}
                    </Stack>
                  </Stack>
                </Grow>
              );
            })}
          </Box>
        )}
      </Stack>

      <Dialog open={doctorToApprove !== null} onClose={closeDialogs} fullWidth maxWidth="sm"
        aria-labelledby="approve-doctor-title" slotProps={{ paper: { sx: { borderRadius: 4 } } }}>
        <DialogTitle id="approve-doctor-title">Approve doctor</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {approve.isError && <TemporaryAlert key={approve.submittedAt} severity="error">{getMessage(approve.error, 'Failed to approve the doctor. Please try again.')}</TemporaryAlert>}
            <DialogContentText>
              Are you sure you want to approve {doctorToApprove?.fullName?.trim() || 'this doctor'}? The account can be used after the email is confirmed.
            </DialogContentText>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3, gap: 1 }}>
          <Button disabled={approve.isPending} onClick={closeDialogs} sx={{ borderRadius: 3 }}>Cancel</Button>
          <Button variant="contained" disabled={approve.isPending} onClick={handleApprove}
            startIcon={approve.isPending ? <CircularProgress size={18} color="inherit" /> : undefined} sx={{ borderRadius: 3 }}>
            {approve.isPending ? 'Approving...' : 'Approve'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={doctorToReject !== null} fullScreen={fullScreen} onClose={closeDialogs} fullWidth maxWidth="sm"
        aria-labelledby="reject-doctor-title" slotProps={{ paper: { sx: { borderRadius: 4 } } }}>
        <Box component="form" noValidate onSubmit={handleSubmit(handleReject)}>
          <DialogTitle id="reject-doctor-title">Reject doctor</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              {reject.isError && <TemporaryAlert key={reject.submittedAt} severity="error">{getMessage(reject.error, 'Failed to reject the doctor. Please try again.')}</TemporaryAlert>}
              <DialogContentText>
                Write the reason for rejecting {doctorToReject?.fullName?.trim() || 'this doctor'}. The doctor will see it.
              </DialogContentText>
              <TextField {...register('reason')} label="Reason" required multiline minRows={3} fullWidth disabled={reject.isPending}
                error={!!errors.reason} helperText={errors.reason?.message}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }} />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 3, gap: 1 }}>
            <Button type="button" disabled={reject.isPending} onClick={closeDialogs} sx={{ borderRadius: 3 }}>Cancel</Button>
            <Button type="submit" variant="contained" color="error" disabled={reject.isPending}
              startIcon={reject.isPending ? <CircularProgress size={18} color="inherit" /> : undefined} sx={{ borderRadius: 3 }}>
              {reject.isPending ? 'Rejecting...' : 'Reject'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Box>
  );
}

export default function DoctorApprovals() {
  const { version } = useAuth();
  return <DoctorApprovalsContent key={version} />;
}
