import { FEEDBACK_DURATION } from '../../components/layout/TemporaryAlert.jsx';
import { useState } from 'react';
import { Alert, Box, Button, CircularProgress, Paper, Skeleton, Snackbar, Stack, Typography } from '@mui/material';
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
      sx={{ p: { xs: 3, md: 4 }, borderRadius: 3, minWidth: 0 }}>
      <Typography id="reading-history-title" component="h3" variant="h6" sx={{ mb: 3 }}>{title}</Typography>
      {query.isPending ? (
        <Stack spacing={2.5} role="status" aria-label="Loading readings">
          <Typography color="text.secondary">Loading your readings...</Typography>
          {[1, 2, 3].map(row => <Box key={row}><Skeleton width="45%" /><Skeleton width="30%" /></Box>)}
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
            /* One column (with dividers) up to lg, cards in a grid from xl. */
            <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 2.5,
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', xl: 'repeat(auto-fill, minmax(280px, 1fr))' } }}>
              {query.data.map((reading, index) => {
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
                  <Box component="li" key={reading.id} className="stagger-item" style={{ '--stagger-index': index }} sx={{
                    display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'minmax(0, 1fr) minmax(0, 1fr)', xl: '1fr' }, gap: 1, minWidth: 0,
                    borderStyle: 'solid', borderColor: 'divider', borderWidth: { xs: '0 0 1px', xl: '1px' }, pb: { xs: 2.5, xl: 2 }, p: { xl: 2 }, borderRadius: { xl: 3 },
                    '&:last-of-type': { borderWidth: { xs: 0, xl: '1px' }, pb: { xs: 0, xl: 2 } },
                  }}>
                    <Box>
                      <Typography fontWeight={700}>{type}</Typography>
                      <Typography variant="body2" color="text.secondary">{formatDate(reading.timestamp)}</Typography>
                    </Box>
                    <Stack spacing={0.5} sx={{ textAlign: { xs: 'left', sm: 'right', xl: 'left' } }}>
                      {hasPressure && <Typography>{systolic ?? '—'} / {diastolic ?? '—'} mmHg</Typography>}
                      {hasGlucose && <Typography>{glucoseLevel} mg/dL</Typography>}
                      {!readOnly && <Button size="small" disabled={reading.id == null || (!hasPressure && !hasGlucose)}
                        onClick={() => { setUpdateSuccess(false); setSelectedReading(reading); }}
                        aria-label={`Edit ${type.toLowerCase()} reading from ${formatDate(reading.timestamp)}`}
                        sx={{ alignSelf: { xs: 'flex-start', sm: 'flex-end', xl: 'flex-start' }, borderRadius: 3 }}>
                        Edit
                      </Button>}
                      {!readOnly && <Button size="small" color="error" disabled={!Number.isSafeInteger(reading.id) || reading.id <= 0}
                        startIcon={<MaterialIcon name="delete_outline" sx={{ fontSize: 18 }} />}
                        onClick={() => { setDeleteSuccess(false); setReadingToDelete(reading.id); }}
                        aria-label={`Delete ${type.toLowerCase()} reading from ${formatDate(reading.timestamp)}`}
                        sx={{ alignSelf: { xs: 'flex-start', sm: 'flex-end', xl: 'flex-start' }, borderRadius: 3 }}>
                        Delete
                      </Button>}
                    </Stack>
                  </Box>
                );
              })}
            </Box>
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
