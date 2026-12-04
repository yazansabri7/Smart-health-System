import { useState } from 'react';
import { Alert, Box, Button, Chip, Collapse, Divider, Grow, LinearProgress, Paper, Stack, Typography } from '@mui/material';
import MaterialIcon from '../../components/layout/MaterialIcon';
import { formatAnalysisDate } from '../../services/analysisFormat.js';

const riskColors = { Low: 'success', Medium: 'warning', High: 'error' };

// "NeedsAttention" -> "Needs attention"
function formatWords(value) {
  const text = String(value ?? '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function RiskChip({ riskLevel }) {
  return <Chip size="small" color={riskColors[riskLevel] || 'default'} label={`${riskLevel || 'Unknown'} risk`}
    sx={{ fontWeight: 700, ...(riskLevel === 'High' && { animation: 'riskPulse 2s ease-in-out infinite', '@media (prefers-reduced-motion: reduce)': { animation: 'none' } }) }} />;
}

// A friendly waiting state; the analysis can take up to 30 seconds.
export function AnalyzingIndicator({ text = 'Analyzing your readings…' }) {
  return (
    <Paper variant="outlined" role="status" aria-live="polite" sx={{ p: 3, borderRadius: 3, textAlign: 'center' }}>
      <Box sx={{ display: 'inline-flex', color: 'primary.main', mb: 1,
        '@keyframes analyzingPulse': { '0%, 100%': { transform: 'scale(1)', opacity: 0.7 }, '50%': { transform: 'scale(1.2)', opacity: 1 } },
        animation: 'analyzingPulse 1.4s ease-in-out infinite',
        '@media (prefers-reduced-motion: reduce)': { animation: 'none' } }}>
        <MaterialIcon name="psychology" sx={{ fontSize: 48 }} />
      </Box>
      <Typography variant="h6">{text}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>This can take up to 30 seconds.</Typography>
      <LinearProgress sx={{ borderRadius: 3 }} />
    </Paper>
  );
}

// One AI analysis. "actions" is shown under the "contact your doctor" line (for example a message button).
export default function AnalysisCard({ analysis, actions }) {
  const [showDetails, setShowDetails] = useState(false);
  const score = Number.isFinite(analysis.riskScore) ? Math.min(1, Math.max(0, analysis.riskScore)) : null;
  const color = riskColors[analysis.riskLevel] || 'primary';
  const recommendations = analysis.recommendations || [];
  const medications = analysis.suggestedMedications || [];
  const warningSigns = analysis.warningSigns || [];

  return (
    // The card grows in when a new analysis is shown.
    <Grow in appear key={analysis.id} timeout={350} style={{ transformOrigin: '0 0 0' }}>
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3, minWidth: 0 }}>
      <Stack spacing={2}>
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
          <RiskChip riskLevel={analysis.riskLevel} />
          {analysis.overallStatus && <Chip size="small" variant="outlined" label={formatWords(analysis.overallStatus)} />}
          <Typography variant="body2" color="text.secondary" sx={{ ml: { sm: 'auto' } }}>{formatAnalysisDate(analysis.createdAt)}</Typography>
        </Stack>

        {score !== null && (
          <Box>
            <Typography variant="caption" color="text.secondary">Risk score {Math.round(score * 100)}%</Typography>
            <LinearProgress variant="determinate" value={score * 100} color={color} aria-label="Risk score" sx={{ height: 8, borderRadius: 3 }} />
          </Box>
        )}

        {analysis.summary && <Typography sx={{ overflowWrap: 'anywhere' }}>{analysis.summary}</Typography>}

        {analysis.shouldContactDoctor && (
          <Alert severity="warning" icon={<MaterialIcon name="medical_services" />} sx={{ fontWeight: 700, border: 1, borderColor: 'warning.main' }}>
            Please contact your doctor.
            {actions && <Box sx={{ mt: 1 }}>{actions}</Box>}
          </Alert>
        )}

        {recommendations.length > 0 && (
          <Box>
            <Typography component="h4" variant="subtitle1" sx={{ fontWeight: 700 }}>Recommendations</Typography>
            <Box component="ul" sx={{ m: 0, pl: 3, overflowWrap: 'anywhere' }}>
              {recommendations.map(item => <li key={item}><Typography component="span">{item}</Typography></li>)}
            </Box>
          </Box>
        )}

        <Box>
          <Button size="small" aria-expanded={showDetails} onClick={() => setShowDetails(open => !open)}
            endIcon={<MaterialIcon name={showDetails ? 'expand_less' : 'expand_more'} />} sx={{ borderRadius: 3 }}>
            Details
          </Button>
          <Collapse in={showDetails} unmountOnExit>
            <Stack spacing={2} sx={{ pt: 1 }}>
              {analysis.bloodPressureAssessment && (
                <Box><Typography variant="subtitle2">Blood pressure</Typography><Typography color="text.secondary">{analysis.bloodPressureAssessment}</Typography></Box>
              )}
              {analysis.glucoseAssessment && (
                <Box><Typography variant="subtitle2">Blood glucose</Typography><Typography color="text.secondary">{analysis.glucoseAssessment}</Typography></Box>
              )}
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                {analysis.trend && <Chip size="small" variant="outlined" label={`Trend: ${formatWords(analysis.trend)}`} />}
                {analysis.urgency && <Chip size="small" variant="outlined" label={`Urgency: ${formatWords(analysis.urgency)}`} />}
                {Number.isFinite(analysis.readingsAnalyzed) && <Chip size="small" variant="outlined" label={`${analysis.readingsAnalyzed} readings analyzed`} />}
              </Stack>
              {medications.length > 0 && (
                <Box>
                  <Typography variant="subtitle2">Suggested medications</Typography>
                  <Stack spacing={1} sx={{ mt: 0.5 }}>
                    {medications.map(medication => (
                      <Box key={medication.name} sx={{ overflowWrap: 'anywhere' }}>
                        <Typography sx={{ fontWeight: 600 }}>{medication.name}</Typography>
                        {medication.purpose && <Typography variant="body2" color="text.secondary">{medication.purpose}</Typography>}
                        {medication.notes && <Typography variant="body2" color="text.secondary">{medication.notes}</Typography>}
                      </Box>
                    ))}
                  </Stack>
                  <Typography variant="body2" sx={{ mt: 1, fontWeight: 600 }}>Discuss with your doctor</Typography>
                </Box>
              )}
              {warningSigns.length > 0 && (
                <Box>
                  <Typography variant="subtitle2">Warning signs</Typography>
                  <Box component="ul" sx={{ m: 0, pl: 3, overflowWrap: 'anywhere' }}>
                    {warningSigns.map(item => <li key={item}><Typography component="span" color="text.secondary">{item}</Typography></li>)}
                  </Box>
                </Box>
              )}
            </Stack>
          </Collapse>
        </Box>

        <Divider />
        <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
          {analysis.disclaimer || 'This analysis is not a medical diagnosis. Always follow the advice of your doctor.'}
        </Typography>
      </Stack>
    </Paper>
    </Grow>
  );
}
