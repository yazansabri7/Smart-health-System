import { useState } from 'react';
import { Alert, Box, Button, Paper, Skeleton, Stack, Typography } from '@mui/material';
import TemporaryAlert from '../../components/layout/TemporaryAlert.jsx';
import MaterialIcon from '../../components/layout/MaterialIcon';
import useAnalyzePatient from '../../hooks/useAnalyzePatient.js';
import usePatientAnalysisHistory from '../../hooks/usePatientAnalysisHistory.js';
import AnalysisCard, { AnalyzingIndicator } from './AnalysisCard.jsx';
import { getAnalysisError } from '../../services/analysisFormat.js';
import AnalysisHistoryList from './AnalysisHistoryList.jsx';

// The "AI analysis" section of the doctor's patient page.
export default function PatientAnalysisSection({ patientId }) {
  const [selectedId, setSelectedId] = useState(null);
  const history = usePatientAnalysisHistory(patientId, 10);
  const analyze = useAnalyzePatient();
  const items = history.data || [];
  // Show the analysis the doctor clicked, or the one just made, or the newest one.
  const analysis = items.find(item => item.id === selectedId) ?? analyze.data?.data ?? items[0];

  async function handleAnalyze() {
    try {
      await analyze.mutateAsync(patientId);
      setSelectedId(null);
    } catch {
      // The error is displayed below; the doctor can try again.
    }
  }

  return (
    <Paper component="section" aria-labelledby="patient-analysis-title" variant="outlined" sx={{ p: { xs: 3, md: 4 }, borderRadius: 3, minWidth: 0 }}>
      <Stack direction="row" spacing={2} alignItems="center" justifyContent="space-between" flexWrap="wrap" useFlexGap sx={{ mb: 3 }}>
        <Typography id="patient-analysis-title" component="h3" variant="h6">AI analysis</Typography>
        <Button variant="contained" disabled={analyze.isPending} onClick={handleAnalyze} startIcon={<MaterialIcon name="psychology" sx={analyze.isPending ? { animation: 'analyzePulse 1.2s ease-in-out infinite' } : undefined} />} sx={{ borderRadius: 3 }}>
          {analyze.isPending ? 'Analyzing…' : 'Run new analysis'}
        </Button>
      </Stack>
      <Stack spacing={3}>
        {analyze.isPending && <AnalyzingIndicator text="Analyzing the readings…" />}
        {analyze.isError && <Alert severity="error">{getAnalysisError(analyze.error, 'Unable to analyze the patient. Please try again.')}</Alert>}
        {analyze.isSuccess && analyze.data?.message && (
          <TemporaryAlert key={analyze.submittedAt} severity={analyze.data.data?.isCached ? 'info' : 'success'}>{analyze.data.message}</TemporaryAlert>
        )}
        {history.isPending ? (
          <Skeleton variant="rounded" height={200} aria-label="Loading analyses" />
        ) : history.isError ? (
          <Alert severity="error" action={<Button color="inherit" disabled={history.isFetching} onClick={() => history.refetch()}>Try again</Button>}>
            {getAnalysisError(history.error, 'Unable to load the analyses. Please try again.')}
          </Alert>
        ) : !analysis ? (
          <Typography color="text.secondary">No analyses yet.</Typography>
        ) : (
          <>
            <AnalysisCard analysis={analysis} />
            {items.length > 0 && (
              <Box>
                <Typography component="h4" variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>Previous analyses</Typography>
                <AnalysisHistoryList items={items} selectedId={analysis.id} onSelect={item => setSelectedId(item.id)} />
              </Box>
            )}
          </>
        )}
      </Stack>
    </Paper>
  );
}
