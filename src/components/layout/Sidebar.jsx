import {
  Badge,
  Box,
  Button,
  Divider,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Tooltip,
  Typography,
} from '@mui/material';
import { NavLink } from 'react-router-dom';
import MaterialIcon from './MaterialIcon';
import { useUnreadMessagesCount } from '../../hooks/useChats.js';

export default function Sidebar({ role, navigation, collapsed, onNavigate, onLogout }) {
  const unreadMessages = useUnreadMessagesCount(role);
  let logoutTooltip = '';
  if (!onLogout) {
    logoutTooltip = 'Logout is unavailable until authentication is connected';
  } else if (collapsed) {
    logoutTooltip = 'Log out';
  }

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', bgcolor: '#092e32', color: '#ccfbf1',
      '& .MuiTypography-colorTextSecondary': { color: '#b3d3cf' },
      '& .MuiListItemButton-root': { color: '#b3d3cf' },
      '& .MuiListItemButton-root:hover': { color: '#ffffff', bgcolor: 'rgba(153,246,228,0.08)' },
      '& .MuiListItemButton-root.active': { color: '#99f6e4', bgcolor: 'rgba(153,246,228,0.12)' },
      '& .MuiButton-root': { color: '#b3d3cf' },
      '& .MuiDivider-root': { borderColor: 'rgba(153,246,228,0.12)' },
    }}>
      <Box sx={{ height: 88, px: collapsed ? 2 : 3, display: 'flex', alignItems: 'center', gap: 1.5, flexShrink: 0 }}>
        <Box sx={{
          width: 40,
          height: 40,
          borderRadius: 3,
          bgcolor: 'primary.main',
          color: 'primary.contrastText',
          display: 'grid',
          placeItems: 'center',
          flexShrink: 0,
        }}>
          <MaterialIcon name="health_and_safety" />
        </Box>
        {!collapsed && (
          <Box>
            <Typography fontWeight={800} letterSpacing={-0.5}>SmartDHP<Box component="span" sx={{ color: 'primary.main' }}>.</Box></Typography>
            <Typography variant="caption" color="text.secondary">Digital healthcare</Typography>
          </Box>
        )}
      </Box>
      <Divider />
      {!collapsed && (
        <Typography variant="overline" color="text.secondary" sx={{ px: 3, pt: 2.5, pb: 1 }}>
          {role} workspace
        </Typography>
      )}
      <List
        component="nav"
        aria-label={`${role} navigation`}
        sx={{ p: 1.5, pt: collapsed ? 3 : 1, flex: 1, overflowY: 'auto' }}
      >
        {navigation.map(item => (
          <Tooltip key={item.path} title={collapsed ? item.label : ''} placement="right">
            <ListItemButton
              component={NavLink}
              to={item.path}
              end={item.path === navigation[0]?.path}
              onClick={onNavigate}
              aria-label={collapsed ? item.label : undefined}
              sx={{
                minHeight: 48,
                mb: 0.75,
                px: collapsed ? 1.75 : 2,
                borderRadius: 2.5,
                color: 'text.secondary',
                transition: 'background-color 200ms, color 200ms, box-shadow 200ms',
                '& .MuiListItemIcon-root': { transition: 'transform 180ms cubic-bezier(0, 0, 0.2, 1)' },
                '&:hover .MuiListItemIcon-root': { transform: 'scale(1.1)' },
                '@media (prefers-reduced-motion: reduce)': { transition: 'none', '&:hover .MuiListItemIcon-root': { transform: 'none' } },
                '&:hover': { bgcolor: 'action.hover', color: 'primary.main' },
                '&.active': {
                  bgcolor: 'action.selected',
                  boxShadow: 'inset 3px 0 0 currentColor',
                  color: 'primary.main',
                  '& .MuiListItemText-primary': { fontWeight: 700 },
                },
              }}
            >
              <ListItemIcon sx={{ minWidth: collapsed ? 0 : 38, color: 'inherit' }}>
                {item.label === 'Messages' ? (
                  <Badge badgeContent={unreadMessages} color="error" overlap="circular" max={99}
                    anchorOrigin={{ vertical: 'top', horizontal: 'right' }} invisible={!(unreadMessages > 0)}
                    sx={{ overflow: 'visible' }}>
                    <MaterialIcon name={item.icon} />
                  </Badge>
                ) : <MaterialIcon name={item.icon} />}
              </ListItemIcon>
              {!collapsed && (
                <ListItemText primary={item.label} slotProps={{ primary: { fontSize: 14, fontWeight: 500 } }} />
              )}
            </ListItemButton>
          </Tooltip>
        ))}
      </List>
      <Box sx={{ p: 1.5, borderTop: 1, borderColor: 'divider' }}>
        <Tooltip title={logoutTooltip} placement="right">
          <Box>
            <Button
              disabled={!onLogout}
              onClick={onLogout}
              fullWidth
              aria-label="Log out"
              sx={{
                minWidth: 0,
                minHeight: 44,
                justifyContent: collapsed ? 'center' : 'flex-start',
                gap: 1.5,
                px: 2,
                color: 'text.secondary',
              }}
            >
              <MaterialIcon name="logout" />
              {!collapsed && 'Log out'}
            </Button>
          </Box>
        </Tooltip>
      </Box>
    </Box>
  );
}
