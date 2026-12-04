import TemporaryAlert from '../layout/TemporaryAlert.jsx';
import { useRef, useState } from 'react';
import { Alert, Avatar, Badge, Box, Button, CircularProgress, Divider, IconButton, List, ListItem, ListItemButton, Popover, Skeleton, Stack, Tooltip, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useNavigate } from 'react-router-dom';
import MaterialIcon from '../layout/MaterialIcon';
import useAuth from '../../auth/useAuth.js';
import useNotifications, { getNotificationTarget } from '../../hooks/useNotifications.js';
import useUnreadCount from '../../hooks/useUnreadCount.js';
import useMarkNotificationRead from '../../hooks/useMarkNotificationRead.js';
import useMarkAllNotificationsRead from '../../hooks/useMarkAllNotificationsRead.js';
import { parseBackendTimestamp } from '../../services/backendTimestamps.js';

const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function NotificationBellContent() {
  const [anchor, setAnchor] = useState(null);
  const { session } = useAuth();
  const navigate = useNavigate();
  const notifications = useNotifications(Boolean(anchor));
  const unread = useUnreadCount();
  // Animate the bell only when the unread count goes up (not on the first load).
  const [previousUnread, setPreviousUnread] = useState(unread.data);
  const [rings, setRings] = useState(0);
  if (unread.data !== previousUnread) {
    setPreviousUnread(unread.data);
    if (previousUnread !== undefined && unread.data > previousUnread) setRings(rings + 1);
  }
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const submitting = useRef(false);
  const loadingOlder = useRef(false);
  const pending = markRead.isPending || markAll.isPending;
  const items = notifications.data?.items || [];
  const mutationError = markRead.error || markAll.error;
  const backendMessage = mutationError?.response?.data?.message || mutationError?.message;

  async function handleMarkRead(notification) {
    if (submitting.current || notification.isRead !== false) return;
    submitting.current = true;
    markRead.reset();
    markAll.reset();
    try {
      await markRead.mutateAsync(notification.id);
    } catch {
      // Preserve the list and show the error so the user can retry.
    } finally {
      submitting.current = false;
    }
  }

  async function handleNotificationClick(notification) {
    await handleMarkRead(notification);
    const target = getNotificationTarget(notification, session?.role);
    if (!target) return;
    setAnchor(null);
    navigate(target.path, { state: target.state });
  }

  async function handleMarkAll() {
    if (submitting.current || !(unread.data > 0)) return;
    submitting.current = true;
    markRead.reset();
    markAll.reset();
    try {
      await markAll.mutateAsync();
    } catch {
      // Failed mutations must not change read state.
    } finally {
      submitting.current = false;
    }
  }

  async function handleLoadOlder() {
    if (loadingOlder.current || notifications.isFetching || !notifications.hasNextPage) return;
    loadingOlder.current = true;
    try {
      await notifications.fetchNextPage({ cancelRefetch: false });
    } finally {
      loadingOlder.current = false;
    }
  }

  return (
    <>
      <Tooltip title="Notifications">
        <IconButton aria-label="Notifications" aria-haspopup="dialog" aria-expanded={Boolean(anchor)}
          aria-controls={anchor ? 'notification-menu' : undefined} sx={{ overflow: 'visible' }}
          onClick={event => {
            setAnchor(event.currentTarget);
            unread.refetch();
          }}>
          <Badge key={rings} badgeContent={unread.data} color="error" overlap="circular"
            anchorOrigin={{ vertical: 'top', horizontal: 'right' }} invisible={!(unread.data > 0)}
            sx={{ overflow: 'visible', '& .MuiBadge-badge': rings > 0 ? { animation: 'badgePop 400ms cubic-bezier(0, 0, 0.2, 1) 1 backwards', '@media (prefers-reduced-motion: reduce)': { animation: 'none' } } : undefined }}>
            <MaterialIcon name="notifications" sx={rings > 0 ? { animation: 'bellShake 500ms ease-in-out 1', transformOrigin: '50% 12%', '@media (prefers-reduced-motion: reduce)': { animation: 'none' } } : undefined} />
          </Badge>
        </IconButton>
      </Tooltip>
      <Popover id="notification-menu" anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { width: 400, maxWidth: 'calc(100vw - 32px)', borderRadius: 3, mt: 1 } } }}>
        <Box role="dialog" aria-labelledby="notifications-title">
          <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1} sx={{ p: 2 }}>
            <Typography id="notifications-title" component="h2" variant="h6">Notifications</Typography>
            <Button size="small" disabled={pending || !(unread.data > 0)} onClick={handleMarkAll}
              startIcon={markAll.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}>
              Mark all as read
            </Button>
          </Stack>
          <Divider />
          {unread.isError && <Alert severity="error" sx={{ m: 2 }} action={
            <Button color="inherit" disabled={unread.isFetching} onClick={() => unread.refetch()}>Retry</Button>
          }>Unable to load unread count.</Alert>}
          {mutationError && <TemporaryAlert key={Math.max(markRead.submittedAt, markAll.submittedAt)} severity="error" sx={{ m: 2 }}>
            {typeof backendMessage === 'string' && backendMessage.trim() ? backendMessage : 'Unable to update notifications. Please try again.'}
          </TemporaryAlert>}
          <Box sx={{ maxHeight: 420, overflowY: 'auto' }} aria-busy={notifications.isFetching || pending}>
            {notifications.isPending ? (
              <Stack spacing={2} role="status" aria-label="Loading notifications" sx={{ p: 2 }}>
                {[1, 2, 3].map(row => (
                  <Stack key={row} direction="row" spacing={1.5}>
                    <Skeleton variant="circular" width={36} height={36} />
                    <Box sx={{ flex: 1 }}><Skeleton width="60%" /><Skeleton width="90%" /></Box>
                  </Stack>
                ))}
              </Stack>
            ) : notifications.isError && items.length === 0 ? (
              <Alert severity="error" sx={{ m: 2 }} action={
                <Button color="inherit" disabled={notifications.isFetching} onClick={() => notifications.refetch()}>Retry</Button>
              }>Unable to load notifications. Please try again.</Alert>
            ) : items.length === 0 ? (
              <Typography color="text.secondary" sx={{ p: 3 }}>No notifications yet</Typography>
            ) : (
              <List disablePadding aria-label="Notifications">
                {items.map((notification, index) => {
                  const date = parseBackendTimestamp(notification.createdAt);
                  return (
                    <ListItem key={notification.id} disablePadding className="stagger-item" style={{ '--stagger-index': index }}>
                      <ListItemButton onClick={() => handleNotificationClick(notification)} disabled={pending}
                        aria-label={`${notification.isRead === false ? 'Unread: ' : ''}${notification.title}`}
                        sx={{ alignItems: 'flex-start', p: 2,
                          bgcolor: theme => notification.isRead === false ? alpha(theme.palette.error.main, 0.08) : undefined,
                          '&:hover': { bgcolor: theme => notification.isRead === false ? alpha(theme.palette.error.main, 0.12) : undefined },
                        }}>
                        <Avatar src={notification.actorProfilePicture || undefined} alt={notification.actorName || ''}
                          sx={{ width: 36, height: 36, mr: 1.5, bgcolor: 'action.selected', color: 'primary.main', fontSize: 14 }}>
                          {(notification.actorName || '').split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase()}
                        </Avatar>
                        <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                          <Typography variant="subtitle2" sx={{ fontWeight: notification.isRead === false ? 700 : 500 }}>{notification.title}</Typography>
                          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, whiteSpace: 'pre-wrap' }}>{notification.message}</Typography>
                          {date && <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>{dateFormatter.format(date)}</Typography>}
                        </Box>
                      </ListItemButton>
                    </ListItem>
                  );
                })}
              </List>
            )}
          </Box>
          {notifications.isError && items.length > 0 && <Alert severity="error" sx={{ m: 2 }} action={
            <Button color="inherit" disabled={notifications.isFetching} onClick={notifications.isFetchNextPageError ? handleLoadOlder : () => notifications.refetch()}>Retry</Button>
          }>{notifications.isFetchNextPageError ? 'Unable to load older notifications. Please try again.' : 'Unable to load notifications. Please try again.'}</Alert>}
          {notifications.hasNextPage && !notifications.isFetchNextPageError && <Button onClick={handleLoadOlder}
            disabled={notifications.isFetching || pending} sx={{ m: 2 }}
            startIcon={notifications.isFetchingNextPage ? <CircularProgress size={16} color="inherit" /> : undefined}>
            {notifications.isFetchingNextPage ? 'Loading older notifications...' : 'Load older notifications'}
          </Button>}
        </Box>
      </Popover>
    </>
  );
}

export default function NotificationBell() {
  const { version } = useAuth();
  return <NotificationBellContent key={version} />;
}
