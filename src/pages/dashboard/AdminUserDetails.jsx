import { useState } from 'react';
import { Alert, Avatar, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Divider, IconButton, Paper, Skeleton, Stack, TextField, Typography, useMediaQuery } from '@mui/material';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import TemporaryAlert from '../../components/layout/TemporaryAlert.jsx';
import MaterialIcon from '../../components/layout/MaterialIcon';
import useAdminUser from '../../hooks/useAdminUser.js';
import useBlockUser from '../../hooks/useBlockUser.js';
import useUnblockUser from '../../hooks/useUnblockUser.js';
import useDeleteUser from '../../hooks/useDeleteUser.js';
import useRestoreUser from '../../hooks/useRestoreUser.js';
import useAdminEndConnection from '../../hooks/useAdminEndConnection.js';
import useDownloadDoctorCertificate from '../../hooks/useDownloadDoctorCertificate.js';
import { userReasonSchema } from '../../validations/authSchemas.js';
import AdminEditDoctorDialog from './AdminEditDoctorDialog.jsx';
import { RoleChip, StatusChip } from './UserChips.jsx';

const dateTimeFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function getMessage(error, fallback) {
  const message = error?.response?.data?.message || error?.message;
  return typeof message === 'string' && message.trim() ? message : fallback;
}

function Field({ label, value }) {
  if (value == null || value === '') return null;
  return (
    <Box>
      <Typography component="dt" variant="body2" color="text.secondary">{label}</Typography>
      <Typography component="dd" sx={{ m: 0, overflowWrap: 'anywhere' }}>{String(value)}</Typography>
    </Box>
  );
}

// dialog = { kind: 'block' | 'delete' | 'unblock' | 'restore' | 'endConnection', doctor? }
const confirmTexts = {
  unblock: { title: 'Unblock user', text: 'The user will be able to sign in again.', button: 'Unblock' },
  restore: { title: 'Restore user', text: 'The deleted account will be active again.', button: 'Restore' },
  endConnection: { title: 'End connection', text: 'The patient and the doctor will no longer be connected.', button: 'End connection' },
};

export default function AdminUserDetails({ userId, onClose }) {
  const fullScreen = useMediaQuery(theme => theme.breakpoints.down('sm'));
  const [dialog, setDialog] = useState(null);
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState(null);
  const [dialogError, setDialogError] = useState('');
  const user = useAdminUser(userId);
  const block = useBlockUser();
  const unblock = useUnblockUser();
  const deleteUser = useDeleteUser();
  const restore = useRestoreUser();
  const endConnection = useAdminEndConnection();
  const download = useDownloadDoctorCertificate();
  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: yupResolver(userReasonSchema),
    defaultValues: { reason: '' },
    mode: 'onBlur',
  });
  const pending = block.isPending || unblock.isPending || deleteUser.isPending || restore.isPending || endConnection.isPending;
  const data = user.data;
  const isAdminAccount = data?.role === 'Admin';
  const needsReason = dialog?.kind === 'block' || dialog?.kind === 'delete';

  function openDialog(kind, doctor) {
    setDialogError('');
    reset({ reason: '' });
    setDialog({ kind, doctor });
  }

  function closeDialog() {
    if (!pending) setDialog(null);
  }

  async function runAction(reason) {
    const { kind, doctor } = dialog;
    try {
      let result;
      if (kind === 'block') result = await block.mutateAsync({ userId, reason });
      else if (kind === 'delete') result = await deleteUser.mutateAsync({ userId, reason });
      else if (kind === 'unblock') result = await unblock.mutateAsync(userId);
      else if (kind === 'restore') result = await restore.mutateAsync(userId);
      else result = await endConnection.mutateAsync({ doctorId: doctor.doctorId, patientId: data.patientId });
      setMessage({ id: Date.now(), text: result?.message || 'Done.' });
      setDialog(null);
    } catch (error) {
      // Keep the dialog open so the admin can retry.
      setDialogError(getMessage(error, 'Something went wrong. Please try again.'));
    }
  }

  return (
    <Box sx={{ p: 3 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
        <Typography component="h2" variant="h5" sx={{ fontWeight: 700 }}>User details</Typography>
        <IconButton aria-label="Close details" onClick={onClose}><MaterialIcon name="close" /></IconButton>
      </Stack>

      {user.isPending ? (
        <Stack spacing={2} aria-label="Loading user">
          <Skeleton variant="circular" width={64} height={64} />
          <Skeleton variant="rounded" height={120} />
          <Skeleton variant="rounded" height={160} />
        </Stack>
      ) : user.isError ? (
        <Alert severity="error" action={<Button color="inherit" disabled={user.isFetching} onClick={() => user.refetch()}>Try again</Button>}>
          {getMessage(user.error, 'Unable to load the user. Please try again.')}
        </Alert>
      ) : (
        <Stack spacing={3}>
          {message && <TemporaryAlert key={message.id} severity="success" onClose={() => setMessage(null)}>{message.text}</TemporaryAlert>}
          {download.isError && <TemporaryAlert key={download.submittedAt} severity="error">
            {getMessage(download.error, 'Unable to download the certificate. Please try again.')}
          </TemporaryAlert>}

          <Stack direction="row" spacing={2} alignItems="center">
            <Avatar src={data.profilePicture || undefined} alt={data.fullName || 'User'} sx={{ width: 64, height: 64, bgcolor: 'action.selected', color: 'primary.main' }}>
              {(data.fullName || '').split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || <MaterialIcon name="person" />}
            </Avatar>
            <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              <Typography component="h3" variant="h6">{data.fullName}</Typography>
              <Stack direction="row" spacing={1} sx={{ mt: 0.5 }}><RoleChip role={data.role} /><StatusChip user={data} /></Stack>
            </Box>
          </Stack>

          {data.isBlocked && !data.isDeleted && data.blockReason && <Alert severity="warning" icon={false}>Blocked: {data.blockReason}</Alert>}
          {data.isDeleted && data.deleteReason && <Alert severity="error" icon={false}>Deleted: {data.deleteReason}</Alert>}
          {!data.emailConfirmed && <Alert severity="info">The email is not confirmed yet.</Alert>}

          {/* Administrator accounts cannot be blocked, deleted or edited. */}
          {!isAdminAccount && (
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {!data.isDeleted && !data.isBlocked && (
                <Button size="small" variant="outlined" color="warning" startIcon={<MaterialIcon name="block" />} onClick={() => openDialog('block')} sx={{ borderRadius: 3 }}>Block</Button>
              )}
              {!data.isDeleted && data.isBlocked && (
                <Button size="small" variant="outlined" startIcon={<MaterialIcon name="lock_open" />} onClick={() => openDialog('unblock')} sx={{ borderRadius: 3 }}>Unblock</Button>
              )}
              {!data.isDeleted && (
                <Button size="small" variant="outlined" color="error" startIcon={<MaterialIcon name="delete" />} onClick={() => openDialog('delete')} sx={{ borderRadius: 3 }}>Delete</Button>
              )}
              {data.isDeleted && (
                <Button size="small" variant="contained" startIcon={<MaterialIcon name="restore_from_trash" />} onClick={() => openDialog('restore')} sx={{ borderRadius: 3 }}>Restore</Button>
              )}
              {data.role === 'Doctor' && !data.isDeleted && (
                <Button size="small" variant="outlined" startIcon={<MaterialIcon name="edit" />} onClick={() => setEditing(true)} sx={{ borderRadius: 3 }}>Edit doctor</Button>
              )}
              {data.role === 'Doctor' && data.hasCertificate && (
                <Button size="small" variant="outlined" disabled={download.isPending} onClick={() => download.mutate(data.doctorId)}
                  startIcon={download.isPending ? <CircularProgress size={16} color="inherit" /> : <MaterialIcon name="download" />} sx={{ borderRadius: 3 }}>
                  Download certificate
                </Button>
              )}
            </Stack>
          )}

          <Paper variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
            <Stack component="dl" spacing={1.5} sx={{ m: 0 }}>
              <Field label="Email" value={data.email} />
              <Field label="Phone" value={data.phoneNumber} />
              <Field label="Created" value={data.createdAt && dateTimeFormatter.format(new Date(data.createdAt))} />
              {data.role === 'Patient' && <>
                <Field label="Age" value={data.age} />
                <Field label="Gender" value={data.gender} />
                <Field label="Height" value={data.height != null ? `${data.height} cm` : null} />
                <Field label="Weight" value={data.weight != null ? `${data.weight} kg` : null} />
                <Field label="City" value={data.city} />
                <Field label="Readings" value={data.readingsCount} />
                <Field label="Latest analysis" value={data.latestAnalysis ? `${data.latestAnalysis.riskLevel} risk, ${dateTimeFormatter.format(new Date(data.latestAnalysis.createdAt))}` : 'None yet'} />
              </>}
              {data.role === 'Doctor' && <>
                <Field label="Specialization" value={data.specialization} />
                <Field label="Approval status" value={data.approvalStatus} />
                <Field label="Rejection reason" value={data.rejectionReason} />
                <Field label="Available" value={typeof data.isAvailable === 'boolean' ? (data.isAvailable ? 'Yes' : 'No') : null} />
                <Field label="Patients" value={data.maxPatients != null ? `${data.activePatientsCount ?? 0} of ${data.maxPatients}` : null} />
              </>}
            </Stack>
          </Paper>

          {data.role === 'Patient' && (
            <Box>
              <Typography component="h3" variant="h6" sx={{ mb: 1 }}>Active doctors</Typography>
              {(data.activeDoctors || []).length === 0 ? (
                <Typography color="text.secondary">Not connected to any doctor.</Typography>
              ) : (
                <Stack spacing={1}>
                  {data.activeDoctors.map(doctor => (
                    <Stack key={doctor.doctorId} direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
                      <Typography sx={{ overflowWrap: 'anywhere' }}>{doctor.fullName}</Typography>
                      <Button size="small" color="error" onClick={() => openDialog('endConnection', doctor)} sx={{ borderRadius: 3, flexShrink: 0 }}>End connection</Button>
                    </Stack>
                  ))}
                </Stack>
              )}
            </Box>
          )}

          <Divider />
          <Box>
            <Typography component="h3" variant="h6" sx={{ mb: 1 }}>Recent activity</Typography>
            {(data.recentAuditLogs || []).length === 0 ? (
              <Typography color="text.secondary">No activity yet.</Typography>
            ) : (
              <Stack spacing={1.5}>
                {data.recentAuditLogs.map((log, index) => (
                  <Box key={`${log.createdAt}-${index}`}>
                    <Typography sx={{ fontWeight: 600 }}>{log.action}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {dateTimeFormatter.format(new Date(log.createdAt))}{log.actorName && ` · ${log.actorName}`}
                    </Typography>
                    {log.reason && <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{log.reason}</Typography>}
                  </Box>
                ))}
              </Stack>
            )}
          </Box>
        </Stack>
      )}

      {editing && data && <AdminEditDoctorDialog user={data} onClose={() => setEditing(false)}
        onUpdated={text => { setEditing(false); setMessage({ id: Date.now(), text }); }} />}

      <Dialog open={dialog !== null && !needsReason} onClose={closeDialog} fullWidth maxWidth="sm"
        aria-labelledby="user-confirm-title" slotProps={{ paper: { sx: { borderRadius: 4 } } }}>
        <DialogTitle id="user-confirm-title">{confirmTexts[dialog?.kind]?.title}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {dialogError && <TemporaryAlert key={Math.max(block.submittedAt, unblock.submittedAt, deleteUser.submittedAt, restore.submittedAt, endConnection.submittedAt)} onClose={() => setDialogError('')} severity="error">{dialogError}</TemporaryAlert>}
            <DialogContentText>
              {confirmTexts[dialog?.kind]?.text}{dialog?.doctor && ` (${dialog.doctor.fullName})`}
            </DialogContentText>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3, gap: 1 }}>
          <Button disabled={pending} onClick={closeDialog} sx={{ borderRadius: 3 }}>Cancel</Button>
          <Button variant="contained" disabled={pending} onClick={() => runAction()}
            startIcon={pending ? <CircularProgress size={18} color="inherit" /> : undefined} sx={{ borderRadius: 3 }}>
            {pending ? 'Please wait...' : confirmTexts[dialog?.kind]?.button}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={dialog !== null && needsReason} fullScreen={fullScreen} onClose={closeDialog} fullWidth maxWidth="sm"
        aria-labelledby="user-reason-title" slotProps={{ paper: { sx: { borderRadius: 4 } } }}>
        <Box component="form" noValidate onSubmit={handleSubmit(values => runAction(values.reason))}>
          <DialogTitle id="user-reason-title">{dialog?.kind === 'block' ? 'Block user' : 'Delete user'}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              {dialogError && <TemporaryAlert key={Math.max(block.submittedAt, unblock.submittedAt, deleteUser.submittedAt, restore.submittedAt, endConnection.submittedAt)} onClose={() => setDialogError('')} severity="error">{dialogError}</TemporaryAlert>}
              <DialogContentText>Write the reason for {dialog?.kind === 'block' ? 'blocking' : 'deleting'} {data?.fullName || 'this user'}.</DialogContentText>
              <TextField {...register('reason')} label="Reason" required multiline minRows={3} fullWidth disabled={pending}
                error={!!errors.reason} helperText={errors.reason?.message} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }} />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 3, gap: 1 }}>
            <Button type="button" disabled={pending} onClick={closeDialog} sx={{ borderRadius: 3 }}>Cancel</Button>
            <Button type="submit" variant="contained" color={dialog?.kind === 'block' ? 'warning' : 'error'} disabled={pending}
              startIcon={pending ? <CircularProgress size={18} color="inherit" /> : undefined} sx={{ borderRadius: 3 }}>
              {pending ? 'Please wait...' : dialog?.kind === 'block' ? 'Block' : 'Delete'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Box>
  );
}
