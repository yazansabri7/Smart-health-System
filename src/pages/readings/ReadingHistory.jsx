import { FEEDBACK_DURATION } from '../../components/layout/TemporaryAlert.jsx';
import { useState } from 'react';
import { Alert, Box, Button, CircularProgress, Divider, Paper, Snackbar, Stack, Typography } from '@mui/material';
import EditReadingDialog from './EditReadingDialog.jsx';
import DeleteReadingDialog from './DeleteReadingDialog.jsx';
import MaterialIcon from '../../components/layout/MaterialIcon.jsx';
import { parseBackendTimestamp } from '../../services/backendTimestamps.js';

const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function formatDate(timestamp) {
  const date = parseBackendTimestamp(timestamp);
  return date && !Number.isNaN(date.getTime()) ? dateFormatter.format(date) : 'Date unavailable';
}

export default function ReadingHistory({ query, readOnly = false, title = 'Reading History', emptyText = 'No readings yet. Add your first reading above.', errorText = 'Unable to load your readings. Please try again.' }) {
  const [selectedReading, setSelectedReading] = useState(null);
  const [updateSuccess, setUpdateSuccess] = useState(false);
  const [readingToDelete, setReadingToDelete] = useState(null);
  const [deleteSuccess, setDeleteSuccess] = useState(false);

  function handleDeleted() {
    setReadingToDelete(null);
    setDeleteSuccess(true);
  }

  function handleUpdated() {
    setSelectedReading(null);
    setUpdateSuccess(true);
  }

  return (
    <Paper component="section" aria-labelledby="reading-history-title" variant="outlined"
      sx={{ mt: 3, p: { xs: 3, md: 4 }, borderRadius: 3, maxWidth: 760 }}>
      <Typography id="reading-history-title" component="h3" variant="h6" sx={{ mb: 3 }}>{title}</Typography>
      {query.isPending ? (
        <Stack direction="row" spacing={1.5} alignItems="center" role="status">
          <CircularProgress size={20} aria-label="Loading readings" />
          <Typography color="text.secondary">Loading your readings...</Typography>
        </Stack>
      ) : query.isError ? (
        <Alert severity="error" action={
          <Button color="inherit" disabled={query.isFetching} onClick={() => query.refetch()}>Try again</Button>
        }>
          {errorText}
        </Alert>
      ) : (
        <>
          {query.isFetching && <Typography role="status" color="text.secondary" sx={{ mb: 2 }}>Refreshing readings...</Typography>}
          {query.data.length === 0 ? (
            <Typography color="text.secondary">{emptyText}</Typography>
          ) : (
            <Stack component="ul" spacing={2.5} divider={<Divider component="li" role="presentation" />}
              sx={{ listStyle: 'none', p: 0, m: 0 }}>
              {query.data.map(reading => {
                const systolic = reading.bloodPressure?.systolic;
                const diastolic = reading.bloodPressure?.diastolic;
                const glucoseLevel = reading.glucoseReading?.glucoseLevel;
                const hasPressure = systolic != null || diastolic != null;
                const hasGlucose = glucoseLevel != null;
                let type = 'Reading';
                if (hasPressure && hasGlucose) type = 'Blood Pressure and Blood Glucose';
                else if (hasPressure) type = 'Blood Pressure';
                else if (hasGlucose) type = 'Blood Glucose';

                return (
                  <Box component="li" key={reading.id} sx={{
                    display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'minmax(0, 1fr) minmax(0, 1fr)' }, gap: 1,
                  }}>
                    <Box>
                      <Typography fontWeight={700}>{type}</Typography>
                      <Typography variant="body2" color="text.secondary">{formatDate(reading.timestamp)}</Typography>
                    </Box>
                    <Stack spacing={0.5} sx={{ textAlign: { xs: 'left', sm: 'right' } }}>
                      {hasPressure && <Typography>{systolic ?? '—'} / {diastolic ?? '—'} mmHg</Typography>}
                      {hasGlucose && <Typography>{glucoseLevel} mg/dL</Typography>}
                      {!readOnly && <Button size="small" disabled={reading.id == null || (!hasPressure && !hasGlucose)}
                        onClick={() => { setUpdateSuccess(false); setSelectedReading(reading); }}
                        aria-label={`Edit ${type.toLowerCase()} reading from ${formatDate(reading.timestamp)}`}
                        sx={{ alignSelf: { xs: 'flex-start', sm: 'flex-end' }, borderRadius: 3 }}>
                        Edit
                      </Button>}
                      {!readOnly && <Button size="small" color="error" disabled={!Number.isSafeInteger(reading.id) || reading.id <= 0}
                        startIcon={<MaterialIcon name="delete_outline" sx={{ fontSize: 18 }} />}
                        onClick={() => { setDeleteSuccess(false); setReadingToDelete(reading.id); }}
                        aria-label={`Delete ${type.toLowerCase()} reading from ${formatDate(reading.timestamp)}`}
                        sx={{ alignSelf: { xs: 'flex-start', sm: 'flex-end' }, borderRadius: 3 }}>
                        Delete
                      </Button>}
                    </Stack>
                  </Box>
                );
              })}
            </Stack>
          )}
          {query.hasNextPage && (
            <Button onClick={() => query.fetchNextPage({ cancelRefetch: false })} disabled={query.isFetching}
              startIcon={query.isFetchingNextPage ? <CircularProgress size={18} color="inherit" /> : undefined}
              sx={{ mt: 3, borderRadius: 3 }}>
              {query.isFetchingNextPage ? 'Loading...' : 'Load more'}
            </Button>
          )}
        </>
      )}
      {selectedReading && (
        <EditReadingDialog key={selectedReading.id} reading={selectedReading}
          onClose={() => setSelectedReading(null)} onUpdated={handleUpdated} />
      )}
      {readingToDelete !== null && (
        <DeleteReadingDialog key={readingToDelete} readingId={readingToDelete}
          onClose={() => setReadingToDelete(null)} onDeleted={handleDeleted} />
      )}
      <Snackbar open={deleteSuccess} autoHideDuration={FEEDBACK_DURATION} onClose={() => setDeleteSuccess(false)}>
        <Alert severity="success" onClose={() => setDeleteSuccess(false)}>Your reading has been deleted successfully.</Alert>
      </Snackbar>
      <Snackbar open={updateSuccess} autoHideDuration={FEEDBACK_DURATION} onClose={() => setUpdateSuccess(false)}>
        <Alert severity="success" onClose={() => setUpdateSuccess(false)}>Your reading has been updated successfully.</Alert>
      </Snackbar>
    </Paper>
  );
}
