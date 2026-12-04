import { useState } from 'react';
import {
  AppBar,
  Avatar,
  Box,
  Divider,
  IconButton,
  Menu,
  MenuItem,
  Toolbar,
  Tooltip,
  Typography,
} from '@mui/material';
import { Link } from 'react-router-dom';
import MaterialIcon from '../layout/MaterialIcon';
import NotificationBell from './NotificationBell.jsx';
import useDoctorProfile from '../../hooks/useDoctorProfile.js';
import usePatientProfile from '../../hooks/usePatientProfile.js';
import useAdminProfile from '../../hooks/useAdminProfile.js';

function AdminAvatar({ displayName }) {
  const { data: profile } = useAdminProfile();
  return (
    <Avatar src={profile?.profilePicture || undefined} sx={{ width: 34, height: 34, bgcolor: 'primary.main', fontSize: 14 }}>
      {displayName.charAt(0).toUpperCase() || '?'}
    </Avatar>
  );
}

function PatientAvatar({ displayName }) {
  const { data: profile } = usePatientProfile();
  return (
    <Avatar src={profile?.profilePicture || undefined} sx={{ width: 34, height: 34, bgcolor: 'primary.main', fontSize: 14 }}>
      {displayName.charAt(0).toUpperCase() || '?'}
    </Avatar>
  );
}

function DoctorAvatar({ displayName }) {
  const { data: profile } = useDoctorProfile();
  return (
    <Avatar src={profile?.profilePicture || undefined} sx={{ width: 34, height: 34, bgcolor: 'primary.main', fontSize: 14 }}>
      {displayName.charAt(0).toUpperCase() || '?'}
    </Avatar>
  );
}

export default function Navbar({
  title,
  role,
  user,
  onToggleSidebar,
  sidebarExpanded,
  mode,
  onToggleMode,
  navigation,
  onLogout,
}) {
  const [profileAnchor, setProfileAnchor] = useState(null);
  const [notificationAnchor, setNotificationAnchor] = useState(null);
  const displayName = user?.name || user?.username || `${role} account`;
  const profileLink = navigation.find(item => item.path.endsWith('/profile'));
  const nextMode = mode === 'light' ? 'dark' : 'light';
  const modeIcon = mode === 'light' ? 'dark_mode' : 'light_mode';

  function openProfileMenu(event) {
    setProfileAnchor(event.currentTarget);
  }

  function closeProfileMenu() {
    setProfileAnchor(null);
  }

  function openNotifications(event) {
    setNotificationAnchor(event.currentTarget);
  }

  function closeNotifications() {
    setNotificationAnchor(null);
  }

  function handleLogout() {
    closeProfileMenu();
    if (onLogout) {
      onLogout();
    }
  }

  return (
    <AppBar
      position="sticky"
      elevation={0}
      color="inherit"
      sx={{ top: 0, borderBottom: 1, borderColor: 'divider', bgcolor: 'background.paper', boxShadow: '0 1px 8px rgba(15,23,42,0.025)' }}
    >
      <Toolbar sx={{ gap: { xs: 0.5, sm: 1.5 }, minHeight: '72px !important', px: { xs: 1, sm: 3 } }}>
        <IconButton aria-label="Toggle sidebar" aria-expanded={sidebarExpanded} onClick={onToggleSidebar}>
          <MaterialIcon name="menu" />
        </IconButton>
        <Typography component="h1" noWrap sx={{ fontSize: { xs: 16, sm: 20 }, fontWeight: 750, flex: 1, minWidth: 0 }}>
          {title}
        </Typography>
        <Tooltip title={`Switch to ${nextMode} mode`}>
          <IconButton aria-label={`Switch to ${nextMode} mode`} onClick={onToggleMode}>
            <MaterialIcon name={modeIcon} />
          </IconButton>
        </Tooltip>
        {role === 'Patient' || role === 'Doctor' || role === 'Admin' ? <NotificationBell /> : (
          <>
            <Tooltip title="Notifications">
              <IconButton
                aria-label="Notifications"
                aria-haspopup="menu"
                aria-controls={notificationAnchor ? 'notification-menu' : undefined}
                onClick={openNotifications}
              >
                <MaterialIcon name="notifications" />
              </IconButton>
            </Tooltip>
            <Menu id="notification-menu" anchorEl={notificationAnchor} open={Boolean(notificationAnchor)} onClose={closeNotifications}>
              <MenuItem disabled>Notifications are not connected yet</MenuItem>
            </Menu>
          </>
        )}
        <Tooltip title="Account menu">
          <IconButton
            aria-label="Account menu"
            aria-haspopup="menu"
            aria-controls={profileAnchor ? 'account-menu' : undefined}
            onClick={openProfileMenu}
            sx={{ p: 0.5 }}
          >
            {role === 'Doctor' ? <DoctorAvatar displayName={displayName} /> : role === 'Patient' ? <PatientAvatar displayName={displayName} /> : role === 'Admin' ? <AdminAvatar displayName={displayName} /> : <Avatar src={user?.avatarUrl} sx={{ width: 34, height: 34, bgcolor: 'primary.main', fontSize: 14 }}>
              {displayName.charAt(0).toUpperCase() || '?'}
            </Avatar>}
          </IconButton>
        </Tooltip>
        <Box sx={{ display: { xs: 'none', md: 'flex' }, flexDirection: 'column', justifyContent: 'center', alignSelf: 'center', maxWidth: 160, minWidth: 0 }}>
          <Typography noWrap variant="body2" fontWeight={700} sx={{ lineHeight: 1.3 }}>{displayName}</Typography>
          <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.3 }}>{role}</Typography>
        </Box>
        <Menu id="account-menu" anchorEl={profileAnchor} open={Boolean(profileAnchor)} onClose={closeProfileMenu}>
          <MenuItem disabled>{displayName}</MenuItem>
          <Divider />
          {profileLink && (
            <MenuItem component={Link} to={profileLink.path} onClick={closeProfileMenu}>Profile</MenuItem>
          )}
          <MenuItem disabled={!onLogout} onClick={handleLogout}>Log out</MenuItem>
        </Menu>
      </Toolbar>
    </AppBar>
  );
}
