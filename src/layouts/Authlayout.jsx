import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Suspense } from 'react';
import PageLoader from '../components/layout/PageLoader.jsx';
import { Box, Button, Typography } from '@mui/material';
import CareIllustration from '../components/layout/CareIllustration.jsx';

export default function Authlayout() {
  const navigate = useNavigate();
  const location = useLocation();
  return (

    <Box sx={{ display: { xs: 'block', lg: 'grid' }, gridTemplateColumns: '46% 54%', minHeight: '100dvh', bgcolor: '#ffffff' }}>
      <Box component="aside" sx={{ bgcolor: '#092e32', color: '#ccfbf1', position: { lg: 'sticky' }, top: 0, height: { lg: '100dvh' },
        px: { xs: 3, lg: 6 }, py: { xs: 2.5, lg: 5 }, display: 'flex', flexDirection: 'column', overflow: 'hidden',
        backgroundImage: 'radial-gradient(ellipse at 85% 75%, #13534e 0%, transparent 65%)' }}>
        <Typography fontWeight={800} sx={{ letterSpacing: '-0.06em', fontSize: 27 }}>SmartDHP<Box component="span" sx={{ color: '#14b8a6' }}>+</Box></Typography>
        <Box sx={{ my: 'auto', pt: { xs: 1, lg: 5 } }}>
          <Typography variant="overline" sx={{ display: { xs: 'none', lg: 'block' }, color: '#99f6e4', mb: 2, animation: 'fadeInUp 450ms cubic-bezier(0, 0, 0.2, 1) backwards' }}>CONNECTED HEALTHCARE</Typography>
          <Typography component="p" sx={{ fontSize: { xs: 20, lg: 'clamp(38px, 3.8vw, 60px)' }, fontWeight: 600, letterSpacing: '-0.055em', lineHeight: 1.12, maxWidth: 460, animation: 'fadeInUp 450ms cubic-bezier(0, 0, 0.2, 1) 60ms backwards' }}>
            Better care.<br />Closer together.
          </Typography>
          <Typography sx={{ mt: 2.5, color: '#b3d3cf', display: { xs: 'none', lg: 'block' }, maxWidth: 340, animation: 'fadeInUp 450ms cubic-bezier(0, 0, 0.2, 1) 120ms backwards' }}>Your healthcare journey, all in one place.</Typography>
          {/* The hero image floats gently up and down. */}
          <Box sx={{ display: { xs: 'none', lg: 'block' }, animation: 'floatY 4s ease-in-out infinite' }}>
            <CareIllustration sx={{ maxWidth: 500, mt: 2 }} />
          </Box>
        </Box>
        <Typography variant="caption" sx={{ color: '#b3d3cf', display: { xs: 'none', lg: 'block' } }}>A closer connection between patients and doctors.</Typography>
      </Box>
      {/* The form pane fades in and grows slightly when the page changes (no extra wrapper, so the selectors below are unchanged). */}
      <Box key={location.pathname} className="auth-content" sx={{ minWidth: 0, animation: 'authEnter 350ms cubic-bezier(0, 0, 0.2, 1) backwards',
        '& > div': { minHeight: 'auto !important', bgcolor: '#ffffff', pb: 3 },
        '& .auth-legacy-header': { display: 'none' },
        '& .MuiContainer-root': { mt: '0 !important', py: { xs: 3, sm: 5, lg: 6 }, px: { xs: 3, sm: 5 }, maxWidth: '760px !important' },
        '& .MuiPaper-root': { boxShadow: 'none !important', bgcolor: 'transparent', borderRadius: '0 !important' },
        '& .MuiOutlinedInput-root': { borderRadius: '10px' },
      }}>
        <Button onClick={() => navigate(-1)} aria-label="Go back" sx={{ ml: 3, mt: 2 }}>← Back</Button>
        <Suspense fallback={<PageLoader />}><Outlet /></Suspense>
      </Box>
    </Box>
  )
}
