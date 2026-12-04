import { useState } from 'react';
import { Alert, Box, Button, Skeleton, Stack, Typography, useMediaQuery, useTheme } from '@mui/material';
import { LineChart } from '@mui/x-charts';
import { Link } from 'react-router-dom';
import TemporaryAlert from '../../components/layout/TemporaryAlert.jsx';
import MaterialIcon from '../../components/layout/MaterialIcon';
import useAnalyzeMyHealth from '../../hooks/useAnalyzeMyHealth.js';
import useMyAnalysisHistory from '../../hooks/useMyAnalysisHistory.js';
import DashboardCard from '../dashboard/DashboardCard.jsx';
import { parseBackendTimestamp } from '../../services/backendTimestamps.js';
import AnalysisCard, { AnalyzingIndicator } from './AnalysisCard.jsx';
import { getAnalysisError } from '../../services/analysisFormat.js';
import AnalysisHistoryList from './AnalysisHistoryList.jsx';

const shortDateFormatter = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });

export default function AiPredictions() {
  const theme = useTheme();
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [selectedId, setSelectedId] = useState(null);
  const analyze = useAnalyzeMyHealth();
  const history = useMyAnalysisHistory(10);

  const items = history.data || [];
  // Show the analysis the patient clicked, or the one just made, or the newest one.
  const analysis = items.find(item => item.id === selectedId) ?? analyze.data?.data ?? items[0];
  // The chart goes from the oldest to the newest analysis.
  const chartItems = [...items].reverse().filter(item => Number.isFinite(item.riskScore) && parseBackendTimestamp(item.createdAt));

  async function handleAnalyze() {
    try {
      await analyze.mutateAsync();
      setSelectedId(null);
    } catch {
      // The error is displayed below; the patient can try again.
    }
  }

  return (
    <Box>
      <Typography variant="overline" color="text.secondary">Patient workspace</Typography>
      <Typography component="h2" variant="h4" sx={{ fontWeight: 750, mt: 0.5, mb: 1, fontSize: { xs: 24, sm: 28 } }}>AI Predictions</Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>Get a health analysis based on your latest readings.</Typography>

      <Stack spacing={3}>
        <Button variant="contained" disabled={analyze.isPending} onClick={handleAnalyze} startIcon={<MaterialIcon name="psychology" sx={analyze.isPending ? { animation: 'analyzePulse 1.2s ease-in-out infinite' } : undefined} />}
          sx={{ alignSelf: 'flex-start', borderRadius: 3 }}>
          {analyze.isPending ? 'Analyzing…' : 'Analyze my health'}
        </Button>

        {analyze.isPending && <AnalyzingIndicator text="Analyzing your readings…" />}
        {analyze.isError && <Alert severity="error">{getAnalysisError(analyze.error, 'Unable to analyze your readings. Please try again.')}</Alert>}
        {analyze.isSuccess && analyze.data?.message && (
          <TemporaryAlert key={analyze.submittedAt} severity={analyze.data.data?.isCached ? 'info' : 'success'}>{analyze.data.message}</TemporaryAlert>
        )}

        {history.isPending ? (
          <Skeleton variant="rounded" height={260} aria-label="Loading analyses" />
        ) : history.isError ? (
          <Alert severity="error" action={<Button color="inherit" disabled={history.isFetching} onClick={() => history.refetch()}>Try again</Button>}>
            {getAnalysisError(history.error, 'Unable to load your analyses. Please try again.')}
          </Alert>
        ) : !analysis ? (
          <Typography color="text.secondary">No analyses yet. Press "Analyze my health" to get your first one.</Typography>
        ) : (
          <AnalysisCard analysis={analysis} actions={
            <Button component={Link} to="/patient/messages" size="small" variant="outlined" color="inherit" startIcon={<MaterialIcon name="chat" />} sx={{ borderRadius: 3 }}>
              Message my doctor
            </Button>
          } />
        )}

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' }, gap: 2 }}>
          <DashboardCard index={0} title="Previous analyses" skeleton="list" isPending={history.isPending} isError={history.isError}
            isFetching={history.isFetching} onRetry={() => history.refetch()} isEmpty={items.length === 0}
            empty={<Typography color="text.secondary">No previous analyses.</Typography>}>
            <AnalysisHistoryList items={items} selectedId={analysis?.id} onSelect={item => setSelectedId(item.id)} />
          </DashboardCard>

          <DashboardCard index={1} title="Risk score over time" isPending={history.isPending} isError={history.isError}
            isFetching={history.isFetching} onRetry={() => history.refetch()} isEmpty={chartItems.length === 0}
            empty={<Typography color="text.secondary">The chart appears after your first analysis.</Typography>}>
            <LineChart height={260} hideLegend skipAnimation={reduced}
              series={[{ data: chartItems.map(item => item.riskScore), label: 'Risk score', color: theme.palette.primary.main, valueFormatter: value => `${Math.round(value * 100)}%` }]}
              xAxis={[{ scaleType: 'point', data: chartItems.map(item => parseBackendTimestamp(item.createdAt)), valueFormatter: date => shortDateFormatter.format(date) }]}
              yAxis={[{ min: 0, max: 1, valueFormatter: value => `${Math.round(value * 100)}%` }]} />
          </DashboardCard>
        </Box>
      </Stack>
    </Box>
  );
}
