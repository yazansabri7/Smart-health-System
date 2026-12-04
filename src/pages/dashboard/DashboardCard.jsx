import { Alert, Box, Button, Grow, Paper, Skeleton, Stack, Typography, useMediaQuery } from '@mui/material';

// One dashboard widget: a title, and its own loading, error and empty state.
export default function DashboardCard({ title, action, isPending, isError, isFetching, onRetry, isEmpty, empty, skeleton = 'chart', index = 0, children }) {
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  let content = children;
  if (isPending && skeleton === 'list') {
    content = (
      <Stack spacing={2} aria-label={`Loading ${title}`}>
        {[1, 2, 3, 4].map(row => (
          <Stack key={row} direction="row" spacing={2} alignItems="center">
            <Skeleton variant="circular" width={40} height={40} />
            <Box sx={{ flex: 1 }}><Skeleton width="60%" /><Skeleton width="35%" /></Box>
          </Stack>
        ))}
      </Stack>
    );
  } else if (isPending) {
    content = <Skeleton variant="rounded" height={240} aria-label={`Loading ${title}`} />;
  } else if (isError) {
    content = (
      <Alert severity="error" action={onRetry && <Button color="inherit" disabled={isFetching} onClick={onRetry}>Try again</Button>}>
        Unable to load this section.
      </Alert>
    );
  } else if (isEmpty) {
    content = empty;
  }

  // The lift on hover is on the Paper; Grow sets its own transform on the outer Box.
  return (
    <Grow in timeout={reduced ? 0 : 500} style={{ transformOrigin: '0 0 0', transitionDelay: reduced ? '0ms' : `${Math.min(index, 6) * 60}ms` }}>
      <Box sx={{ minWidth: 0, height: '100%' }}>
        <Paper component="section" variant="outlined" aria-label={title}
          sx={{ height: '100%', p: 3, borderRadius: 3, transition: 'transform 180ms, box-shadow 180ms, border-color 180ms',
            '&:hover': { transform: 'translateY(-2px)', boxShadow: 3, borderColor: 'primary.main' },
            '@media (prefers-reduced-motion: reduce)': { transition: 'none', '&:hover': { transform: 'none' } } }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1} sx={{ mb: 2 }}>
            <Typography component="h3" variant="h6">{title}</Typography>
            {action}
          </Stack>
          {content}
        </Paper>
      </Box>
    </Grow>
  );
}
