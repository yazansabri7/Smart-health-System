import { useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Skeleton, Stack, Typography } from '@mui/material';
import CareIllustration from '../../components/layout/CareIllustration.jsx';
import useMyAnalysisHistory from '../../hooks/useMyAnalysisHistory.js';
import AnalysisCard from './AnalysisCard.jsx';
import { getAnalysisError } from '../../services/analysisFormat.js';
import AnalysisHistoryList from './AnalysisHistoryList.jsx';

export default function Alerts() {
  const [selected, setSelected] = useState(null);
  const history = useMyAnalysisHistory(50);
  // The backend sends the newest first. An alert is a High or Medium risk analysis.
  const alerts = (history.data || []).filter(item => item.riskLevel === 'High' || item.riskLevel === 'Medium');

  return (
    <Box>
      <Typography variant="overline" color="text.secondary">Patient workspace</Typography>
      <Typography component="h2" variant="h4" sx={{ fontWeight: 750, mt: 0.5, mb: 1, fontSize: { xs: 24, sm: 28 } }}>Alerts</Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>Analyses that show a medium or high risk.</Typography>

      {history.isPending ? (
        <Stack spacing={1.5} aria-label="Loading alerts">
          {[1, 2, 3].map(row => <Skeleton key={row} variant="rounded" height={84} />)}
        </Stack>
      ) : history.isError ? (
        <Alert severity="error" action={<Button color="inherit" disabled={history.isFetching} onClick={() => history.refetch()}>Try again</Button>}>
          {getAnalysisError(history.error, 'Unable to load your alerts. Please try again.')}
        </Alert>
      ) : alerts.length === 0 ? (
        <Stack alignItems="center" sx={{ py: 4, color: 'primary.main' }}>
          <CareIllustration sx={{ maxWidth: 240 }} />
          <Typography color="text.secondary">No alerts. Your recent analyses show low risk. 🎉</Typography>
        </Stack>
      ) : (
        <AnalysisHistoryList items={alerts} selectedId={selected?.id} onSelect={setSelected}
          columns={{ xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' }} />
      )}

      <Dialog open={selected !== null} onClose={() => setSelected(null)} fullWidth maxWidth="sm"
        aria-labelledby="alert-analysis-title" slotProps={{ paper: { sx: { borderRadius: 4 } } }}>
        <DialogTitle id="alert-analysis-title">Analysis</DialogTitle>
        <DialogContent>{selected && <Box sx={{ pt: 1 }}><AnalysisCard analysis={selected} /></Box>}</DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={() => setSelected(null)} sx={{ borderRadius: 3 }}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
