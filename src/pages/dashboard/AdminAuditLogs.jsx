import { useEffect, useState } from 'react';
import { Alert, Box, Button, Chip, MenuItem, Pagination, Paper, Skeleton, Stack, TextField, Typography } from '@mui/material';
import CareIllustration from '../../components/layout/CareIllustration.jsx';
import useAdminAuditLogs from '../../hooks/useAdminAuditLogs.js';
import useAuth from '../../auth/useAuth.js';

const dateTimeFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium' });
const pageSize = 20;
const actions = ['DoctorApproved', 'DoctorRejected', 'UserBlocked', 'UserUnblocked', 'UserDeleted', 'UserRestored', 'DoctorCreatedByAdmin', 'DoctorUpdated', 'LinkRemovedByAdmin', 'CertificateDownloaded'];
const actionColors = {
  DoctorApproved: 'success',
  DoctorRejected: 'error',
  UserBlocked: 'warning',
  UserUnblocked: 'success',
  UserDeleted: 'error',
  UserRestored: 'success',
  DoctorCreatedByAdmin: 'primary',
  DoctorUpdated: 'info',
  LinkRemovedByAdmin: 'warning',
  CertificateDownloaded: 'default',
};

// "SomeAction" -> "Some Action"
function actionLabel(action) {
  return String(action).replace(/([a-z])([A-Z])/g, '$1 $2');
}

// { maxPatients: { old: 20, new: 30 } } -> ["maxPatients: 20 → 30"]
function getChanges(changes) {
  if (!changes || typeof changes !== 'object') return [];
  return Object.entries(changes).map(([field, change]) => `${field}: ${change?.old ?? '—'} → ${change?.new ?? '—'}`);
}

function AdminAuditLogsContent() {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [action, setAction] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const logs = useAdminAuditLogs({ action, search: debouncedSearch.trim(), from, to, page, pageSize });

  // Wait 400 ms after the last key before searching.
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  const items = logs.data?.items || [];
  const pageCount = Math.max(1, Math.ceil((logs.data?.totalCount || 0) / pageSize));
  const dateInvalid = from && to && from > to;

  return (
    <Box>
      <Typography variant="overline" color="text.secondary">Admin workspace</Typography>
      <Typography component="h2" variant="h4" sx={{ fontWeight: 750, mt: 0.5, mb: 1, fontSize: { xs: 24, sm: 28 } }}>Audit log</Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>Every action taken by administrators.</Typography>

      <Stack spacing={3}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: '2fr 1.5fr 1fr 1fr' }, gap: 2 }}>
          <TextField label="Search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Actor, target or reason" sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }} />
          <TextField select label="Action" value={action} onChange={event => { setAction(event.target.value); setPage(1); }} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}>
            <MenuItem value="">All</MenuItem>
            {actions.map(item => <MenuItem key={item} value={item}>{actionLabel(item)}</MenuItem>)}
          </TextField>
          <TextField label="From" type="date" value={from} onChange={event => { setFrom(event.target.value); setPage(1); }}
            slotProps={{ inputLabel: { shrink: true } }} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }} />
          <TextField label="To" type="date" value={to} onChange={event => { setTo(event.target.value); setPage(1); }}
            error={!!dateInvalid} helperText={dateInvalid ? 'The end date is before the start date' : undefined}
            slotProps={{ inputLabel: { shrink: true } }} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }} />
        </Box>

        {logs.isPending ? (
          <Stack spacing={1} aria-label="Loading audit log">
            {[1, 2, 3, 4, 5].map(row => <Skeleton key={row} variant="rounded" height={88} />)}
          </Stack>
        ) : logs.isError ? (
          <Alert severity="error" action={<Button color="inherit" disabled={logs.isFetching} onClick={() => logs.refetch()}>Try again</Button>}>
            {logs.error?.response?.data?.message || logs.error?.message || 'Unable to load the audit log. Please try again.'}
          </Alert>
        ) : items.length === 0 ? (
          <Stack alignItems="center" sx={{ py: 4, color: 'primary.main' }}>
            <CareIllustration sx={{ maxWidth: 240 }} />
            <Typography color="text.secondary">No audit entries found.</Typography>
          </Stack>
        ) : (
          <Box sx={{ opacity: logs.isPlaceholderData ? 0.6 : 1, transition: 'opacity 150ms' }}>
            <Stack spacing={2}>
              {items.map(log => (
                <Paper key={log.id} variant="outlined" sx={{ p: 2, borderRadius: 3, minWidth: 0 }}>
                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} justifyContent="space-between" alignItems={{ sm: 'center' }}>
                    <Chip size="small" color={actionColors[log.action] || 'default'} label={actionLabel(log.action)} sx={{ alignSelf: 'flex-start' }} />
                    <Typography variant="body2" color="text.secondary">{dateTimeFormatter.format(new Date(log.createdAt))}</Typography>
                  </Stack>
                  <Typography sx={{ mt: 1, overflowWrap: 'anywhere' }}>
                    <strong>{log.actorName || 'System'}</strong>
                    {log.targetName && <> → <strong>{log.targetName}</strong></>}
                    {log.entityType && <Typography component="span" variant="body2" color="text.secondary"> ({log.entityType}{log.entityId != null && ` #${log.entityId}`})</Typography>}
                  </Typography>
                  {log.reason && <Typography variant="body2" sx={{ mt: 0.5, overflowWrap: 'anywhere' }}>Reason: {log.reason}</Typography>}
                  {getChanges(log.changes).map(change => (
                    <Typography key={change} variant="body2" color="text.secondary" sx={{ mt: 0.5, overflowWrap: 'anywhere' }}>{change}</Typography>
                  ))}
                  {log.ipAddress && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>IP {log.ipAddress}</Typography>}
                </Paper>
              ))}
            </Stack>
            {pageCount > 1 && (
              <Stack alignItems="center" sx={{ mt: 3 }}>
                <Pagination count={pageCount} page={page} onChange={(_event, value) => setPage(value)} color="primary" />
              </Stack>
            )}
          </Box>
        )}
      </Stack>
    </Box>
  );
}

export default function AdminAuditLogs() {
  const { version } = useAuth();
  return <AdminAuditLogsContent key={version} />;
}
