import { Box, Paper, Stack, Typography } from '@mui/material';
import { RiskChip } from './AnalysisCard.jsx';
import { formatAnalysisDate } from '../../services/analysisFormat.js';

// A list of analyses (date, risk chip, summary). Clicking one calls onSelect with it.
// columns is the grid-template-columns value (one column by default).
export default function AnalysisHistoryList({ items, selectedId, onSelect, columns = 'minmax(0, 1fr)' }) {
  return (
    <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: columns }}>
      {items.map((item, index) => (
        <Paper key={item.id} component="button" type="button" variant="outlined" className="stagger-item" style={{ '--stagger-index': index }} aria-pressed={item.id === selectedId} onClick={() => onSelect(item)}
          sx={{ p: 2, borderRadius: 3, textAlign: 'left', font: 'inherit', color: 'inherit', cursor: 'pointer', width: '100%',
            borderColor: item.id === selectedId ? 'primary.main' : undefined, borderWidth: item.id === selectedId ? 2 : undefined,
            transition: 'transform 180ms, box-shadow 180ms, border-color 180ms',
            '&:hover': { transform: 'translateY(-2px)', boxShadow: 3, borderColor: 'primary.main' },
            '@media (prefers-reduced-motion: reduce)': { transition: 'none', '&:hover': { transform: 'none' } } }}>
          <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="space-between" sx={{ mb: 0.5 }}>
            <Typography variant="body2" color="text.secondary">{formatAnalysisDate(item.createdAt)}</Typography>
            <RiskChip riskLevel={item.riskLevel} />
          </Stack>
          <Box sx={{ overflowWrap: 'anywhere', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
            <Typography variant="body2">{item.summary}</Typography>
          </Box>
        </Paper>
      ))}
    </Box>
  );
}
