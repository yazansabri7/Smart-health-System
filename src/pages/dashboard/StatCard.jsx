import { Box, Button, Chip, Grow, Paper, Skeleton, Stack, Typography, useMediaQuery } from '@mui/material';
import { Link } from 'react-router-dom';
import MaterialIcon from '../../components/layout/MaterialIcon';
import useCountUp from '../../hooks/useCountUp.js';

function CountUpNumber({ value }) {
  return Math.round(useCountUp(value));
}

// A number card. "values" is a list of numbers shown with a separator, like 128/84.
// With "to" the whole card is a link; "highlight" draws attention to it.
export default function StatCard({ icon, label, values, separator = '', unit = '', status, to, highlight, isPending, isError, isFetching, onRetry, index = 0 }) {
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const hasValue = Array.isArray(values) && values.length > 0 && values.every(Number.isFinite);
  let content;
  if (isPending) {
    content = <Skeleton variant="rounded" height={44} aria-label={`Loading ${label}`} />;
  } else if (isError) {
    content = (
      <Stack direction="row" alignItems="center" spacing={1}>
        <Typography color="text.secondary" variant="body2">Unable to load</Typography>
        {onRetry && <Button size="small" disabled={isFetching} onClick={onRetry}>Retry</Button>}
      </Stack>
    );
  } else if (!hasValue) {
    content = <Typography variant="h4" color="text.secondary" aria-label={`No ${label}`}>—</Typography>;
  } else {
    content = (
      <Stack direction="row" alignItems="baseline" spacing={0.5} flexWrap="wrap">
        <Typography variant="h4" component="p">
          {values.map((value, position) => (
            <Box component="span" key={position}>{position > 0 && separator}<CountUpNumber value={value} /></Box>
          ))}
        </Typography>
        {unit && <Typography variant="body2" color="text.secondary">{unit}</Typography>}
      </Stack>
    );
  }

  return (
    <Grow in timeout={reduced ? 0 : 500} style={{ transformOrigin: '0 0 0', transitionDelay: reduced ? '0ms' : `${Math.min(index, 6) * 60}ms` }}>
      <Box sx={{ minWidth: 0, height: '100%' }}>
        <Paper variant="outlined" {...(to ? { component: Link, to } : {})}
          sx={{ display: 'block', height: '100%', p: 3, borderRadius: 3, color: 'inherit', textDecoration: 'none',
            borderColor: highlight ? 'warning.main' : undefined, borderWidth: highlight ? 2 : undefined, transition: 'transform 180ms, box-shadow 180ms, border-color 180ms',
            '&:hover': { transform: 'translateY(-2px)', boxShadow: 3, borderColor: 'primary.main' },
            '@media (prefers-reduced-motion: reduce)': { transition: 'none', '&:hover': { transform: 'none' } } }}>
          <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 2 }}>
            <Box sx={{ display: 'inline-flex', p: 1.25, borderRadius: 3, bgcolor: 'action.selected', color: 'primary.main' }}>
              <MaterialIcon name={icon} />
            </Box>
            <Typography color="text.secondary" sx={{ fontWeight: 600 }}>{label}</Typography>
          </Stack>
          {content}
          {!isPending && !isError && hasValue && status && (
            <Chip size="small" color={status.color} label={status.label} sx={{ mt: 1.5, fontWeight: status.bold ? 800 : 600 }} />
          )}
        </Paper>
      </Box>
    </Grow>
  );
}
