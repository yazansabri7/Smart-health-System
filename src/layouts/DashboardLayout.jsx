import { Suspense, useMemo, useState } from 'react';
import PageLoader from '../components/layout/PageLoader.jsx';
import {
  Alert,
  Box,
  Drawer,
  GlobalStyles,
  Snackbar,
  ThemeProvider,
  useMediaQuery,
} from '@mui/material';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from '../components/navbar/Navbar';
import Sidebar from '../components/layout/Sidebar';
import useAuth from '../auth/useAuth.js';
import { authSession } from '../auth/session.js';
import { logoutUser } from '../api/account.js';
import useChatConnection from '../hooks/useChatConnection.js';
import { useNotificationConnection } from '../hooks/useNotifications.js';
import { FEEDBACK_DURATION } from '../components/layout/TemporaryAlert.jsx';
import { createDashboardTheme } from '../config/theme.js';

export default function DashboardLayout({ role, navigation }) {
  const { session } = useAuth();
  const user = session?.user;
  function onLogout() {
    // Tell the backend, but never wait for it or stop if it fails.
    logoutUser().catch(() => {});
    // Axios captures the initiating session synchronously; clear local state now.
    authSession.logout();
  }
  // Keep the chat hub connected so the Messages badge updates on every page.
  useChatConnection(role);
  // A new notification from the hub is shown as a short alert with its title.
  const [toast, setToast] = useState(null);
  useNotificationConnection(notification => setToast(notification));
  const isDesktop = useMediaQuery('(min-width:768px)');
  const isWideScreen = useMediaQuery('(min-width:1200px)');
  const [expanded, setExpanded] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mode, setMode] = useState(() => {
    try {
      if (localStorage.getItem('dashboard-color-mode') === 'dark') {
        return 'dark';
      }
      return 'light';
    } catch {
      return 'light';
    }
  });
  const location = useLocation();

  // Until the user toggles it, the sidebar follows the screen width.
  const collapsed = !(expanded ?? isWideScreen);
  const sidebarWidth = collapsed ? 80 : 264;

  // Keep the theme object stable when only the drawer or menu changes.
  const theme = useMemo(() => createDashboardTheme(mode), [mode]);

  const currentPage = navigation.find(item => {
    const isExactMatch = location.pathname === item.path;
    const isChildMatch = item.path !== navigation[0]?.path &&
      location.pathname.startsWith(`${item.path}/`);
    return isExactMatch || isChildMatch;
  });

  function handleToggleMode() {
    let nextMode = 'light';
    if (mode === 'light') {
      nextMode = 'dark';
    }
    setMode(nextMode);
    try {
      localStorage.setItem('dashboard-color-mode', nextMode);
    } catch {
      // The toggle still works when browser storage is unavailable.
    }
  }

  function handleToggleSidebar() {
    if (isDesktop) {
      setExpanded(collapsed);
    } else {
      setMobileOpen(open => !open);
    }
  }

  function closeMobileSidebar() {
    setMobileOpen(false);
  }

  return (
    <ThemeProvider theme={theme}>
      {/* The browser needs color-scheme to draw dark scrollbars and form controls; this layout has its own light/dark theme. */}
      <GlobalStyles styles={theme => ({
        html: { colorScheme: theme.palette.mode, scrollbarWidth: 'thin', scrollbarColor: `${theme.palette.divider} transparent` },
        '*': { scrollbarWidth: 'thin', scrollbarColor: `${theme.palette.divider} transparent` },
        '*::-webkit-scrollbar': { width: 8, height: 8 },
        '*::-webkit-scrollbar-track': { background: 'transparent' },
        '*::-webkit-scrollbar-thumb': { backgroundColor: theme.palette.divider, borderRadius: 8 },
        '*::-webkit-scrollbar-thumb:hover': { backgroundColor: theme.palette.action.disabled },
      })} />
      <GlobalStyles styles={{
        body: { margin: 0 },
        '.material-symbols-outlined': {
          fontFamily: 'Material Symbols Outlined',
          fontWeight: 'normal',
          fontStyle: 'normal',
          display: 'inline-block',
          whiteSpace: 'nowrap',
          wordWrap: 'normal',
          direction: 'ltr',
          fontFeatureSettings: '"liga"',
          WebkitFontSmoothing: 'antialiased',
        },
      }} />
      <Box sx={{
        minHeight: '100dvh',
        bgcolor: 'background.default',
        color: 'text.primary',
        display: 'flex',
        width: '100%',
        '&, & *': { boxSizing: 'border-box' },
      }}>
        {isDesktop && (
          <Drawer
            variant="permanent"
            sx={{
              width: sidebarWidth,
              flexShrink: 0,
              '& .MuiDrawer-paper': {
                width: sidebarWidth,
                transition: 'width 180ms ease',
                borderRight: 1,
                borderColor: 'divider',
              },
            }}
          >
            <Sidebar role={role} navigation={navigation} collapsed={collapsed} onLogout={onLogout} />
          </Drawer>
        )}
        {!isDesktop && (
          <Drawer
            variant="temporary"
            open={mobileOpen}
            onClose={closeMobileSidebar}
            slotProps={{ paper: { sx: { width: 264, maxWidth: 'calc(100vw - 32px)' } } }}
          >
            <Sidebar
              role={role}
              navigation={navigation}
              collapsed={false}
              onNavigate={closeMobileSidebar}
              onLogout={onLogout}
            />
          </Drawer>
        )}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Navbar
            title={currentPage?.label || 'Dashboard'}
            role={role}
            user={user}
            navigation={navigation}
            mode={mode}
            onToggleMode={handleToggleMode}
            sidebarExpanded={isDesktop ? !collapsed : mobileOpen}
            onToggleSidebar={handleToggleSidebar}
            onLogout={onLogout}
          />
          <Box component="main" id="dashboard-content" sx={{
            p: { xs: 2, sm: 3, lg: 4 },
            width: '100%',
            maxWidth: 1600,
            mx: 'auto',
            overflowWrap: 'anywhere',
          }}>
            {/* The key replays a short fade and slide-up when the page changes. */}
            <Box key={location.pathname} sx={{ animation: 'fadeInUp 300ms cubic-bezier(0, 0, 0.2, 1) backwards' }}>
              <Suspense fallback={<PageLoader />}><Outlet /></Suspense>
            </Box>
          </Box>
        </Box>
        <Snackbar key={toast ? `${toast.id}-${toast.createdAt}` : 'none'} open={toast !== null} autoHideDuration={FEEDBACK_DURATION} onClose={() => setToast(null)}>
          <Alert severity="info" onClose={() => setToast(null)}>{toast?.title}</Alert>
        </Snackbar>
      </Box>
    </ThemeProvider>
  );
}
