import { Box, Button, Chip, Paper, Stack, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { patientNavigation, doctorNavigation, adminNavigation } from '../../config/navigation';
import MaterialIcon from '../../components/layout/MaterialIcon';
import CareIllustration from '../../components/layout/CareIllustration.jsx';

export default function DashboardPlaceholder({ title, role = 'Patient', icon = 'dashboard' }) {
  const navigation = role === 'Doctor' ? doctorNavigation : role === 'Patient' ? patientNavigation : adminNavigation;
  if (title === 'Dashboard') return (
    <Box>
      <Box sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', p: { xs: 3, md: 5 }, mb: 4, borderRadius: 3,
        display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.4fr 1fr' }, alignItems: 'center', overflow: 'hidden' }}>
        <Box>
          <Typography variant="overline">SmartDHP / {role} workspace</Typography>
          <Typography component="h2" sx={{ mt: 2, mb: 2, fontSize: { xs: 30, md: 44 }, fontWeight: 650, letterSpacing: '-0.05em', lineHeight: 1.15 }}>Your care,<br />connected.</Typography>
          <Typography sx={{ maxWidth: 400 }}>Access your healthcare tools and keep everything in one place.</Typography>
        </Box>
        <CareIllustration sx={{ maxWidth: 320, justifySelf: 'end', display: { xs: 'none', md: 'block' } }} />
      </Box>
      <Typography variant="h6" sx={{ mb: 2 }}>Your workspace</Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: 2 }}>
        {navigation.slice(1).map(item => (
          <Paper key={item.path} variant="outlined" sx={{ p: 3, borderRadius: 3, position: 'relative', '&:hover': { borderColor: 'primary.main', bgcolor: 'action.hover' } }}>
            <Stack spacing={2} alignItems="flex-start">
              <MaterialIcon name={item.icon} sx={{ color: 'primary.main', fontSize: 28 }} />
              <Typography variant="h6">{item.label}</Typography>
              <Button component={Link} to={item.path} endIcon={<MaterialIcon name="arrow_forward" />}
                sx={{ '&::after': { content: '""', position: 'absolute', inset: 0 } }}>Open {item.label}</Button>
            </Stack>
          </Paper>
        ))}
        {navigation.length === 1 && <Paper variant="outlined" sx={{ p: 3 }}><Typography>Your workspace is ready.</Typography></Paper>}
      </Box>
    </Box>
  );
  return (
    <Box>
      <Typography variant="overline" color="text.secondary">{role} workspace</Typography>
      <Typography component="h2" variant="h4" sx={{ fontWeight: 750, mt: 0.5, mb: 1, fontSize: { xs: 26, sm: 32 } }}>
        {title}
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>Your healthcare workspace, in one place.</Typography>
      <Paper variant="outlined" sx={{ p: { xs: 3, md: 6 }, borderRadius: 4, textAlign: 'center' }}>
        <Box sx={{ display: 'inline-flex', p: 2, borderRadius: 3, bgcolor: 'action.selected', color: 'primary.main', mb: 2 }}>
          <MaterialIcon name={icon} sx={{ fontSize: 32 }} />
        </Box>
        <Typography variant="h6" sx={{ mb: 1 }}>{title}</Typography>
        <Chip label="Planned feature" size="small" variant="outlined" sx={{ mb: 2 }} />
        <Typography color="text.secondary" sx={{ maxWidth: 440, mx: 'auto' }}>
          This page is a placeholder. {title} features will be available in a future phase.
        </Typography>
      </Paper>
    </Box>
  );
}
