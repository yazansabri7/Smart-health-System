import { CircularProgress, Stack, Typography } from '@mui/material';

export default function PageLoader() {
  return (
    <Stack role="status" aria-live="polite" spacing={2} alignItems="center" justifyContent="center" sx={{ minHeight: 240, p: 3 }}>
      <CircularProgress size={28} />
      <Typography color="text.secondary">Loading page...</Typography>
    </Stack>
  );
}
