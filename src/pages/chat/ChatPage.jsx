import { useMemo, useState, useSyncExternalStore } from 'react';
import { Alert, Avatar, Badge, Box, Button, Chip, Skeleton, List, ListItemButton, Paper, Stack, Typography } from '@mui/material';
import { useLocation } from 'react-router-dom';
import useAuth from '../../auth/useAuth.js';
import useChats from '../../hooks/useChats.js';
import { chatService } from '../../services/signalrService.js';
import ChatConversation from './ChatConversation.jsx';
import { getChatUserId } from '../../auth/jwt.js';
import CareIllustration from '../../components/layout/CareIllustration.jsx';
import { isOwnMessage } from '../../services/chatMessages.js';

const timeFormatter = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' });
const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const shortDateFormatter = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });

// Short text for the conversation list (local time): today shows the time, yesterday "Yesterday",
// this year "Nov 23", and older days "Nov 23, 2025".
function formatChatTime(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return '';
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return timeFormatter.format(date);
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.getFullYear() === now.getFullYear() ? shortDateFormatter.format(date) : dateFormatter.format(date);
}

function ChatWorkspace({ currentUserId, role }) {
  const chats = useChats(role);
  // DashboardLayout owns the subscription; this page only observes its status.
  const status = useSyncExternalStore(chatService.subscribe, chatService.getSnapshot, chatService.getSnapshot);
  const location = useLocation();
  // The My Doctors page can open a specific chat by sending its id.
  const [selectedId, setSelectedId] = useState(location.state?.chatId ?? null);
  const availableChats = (chats.data || []).filter(chat => Number.isSafeInteger(chat?.id) && chat.id > 0);
  const selectedChat = availableChats.find(chat => chat.id === selectedId);
  const conversationTitle = chat => {
    const fullName = typeof chat.fullName === 'string' ? chat.fullName.trim() : '';
    return fullName || (role === 'Doctor' ? 'Patient' : 'Doctor');
  };

  return (
    // The height is the screen minus the navbar (72px + 1px border) and the page padding (16px, 24px or 32px top and bottom).
    <Box sx={{ height: { xs: 'calc(100dvh - 105px)', sm: 'calc(100dvh - 121px)', lg: 'calc(100dvh - 137px)' }, minHeight: 420, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
      <Stack direction="row" spacing={1.5} alignItems="baseline" flexWrap="wrap" useFlexGap sx={{ mb: 1.5, flexShrink: 0 }}>
        <Typography component="h2" variant="h4" sx={{ fontWeight: 750, fontSize: { xs: 22, sm: 26 } }}>Messages</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ display: { xs: 'none', sm: 'block' } }}>
          {role === 'Doctor' ? 'Your conversations with your patients.' : 'Your conversations with your doctors.'}
        </Typography>
      </Stack>
      <Paper variant="outlined" sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden', borderRadius: 3 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={2} sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: 'divider', flexShrink: 0 }}>
          <Typography component="h3" variant="h6">Conversations</Typography>
          <Stack direction="row" spacing={1} alignItems="center" role="status" aria-label={`Messaging connection: ${status}`} sx={{ ml: 'auto' }}>
            <Box sx={{ width: 7, height: 7, flexShrink: 0, display: 'block', borderRadius: '50%', bgcolor: status === 'Connected' ? 'success.main' : status === 'Disconnected' ? 'error.main' : 'warning.main' }} />
            <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1 }}>{status}</Typography>
          </Stack>
        </Stack>
        {status === 'Disconnected' && <Alert severity="warning" sx={{ m: 1.5, flexShrink: 0 }} action={
          <Button color="inherit" onClick={() => chatService.connectChat().catch(() => {})}>Reconnect</Button>
        }>Chat is disconnected. Reconnect to send messages.</Alert>}
        {chats.isPending ? <Stack spacing={2} sx={{ p: 3 }} aria-label="Loading conversations">{[1, 2, 3].map(row => <Skeleton key={row} variant="rounded" height={64} />)}</Stack> : chats.isError ? (
          <Alert severity="error" action={<Button color="inherit" onClick={() => chats.refetch()} disabled={chats.isFetching}>Try again</Button>}>
            Unable to load conversations. Please try again.
          </Alert>
        ) : availableChats.length === 0 ? (
          <Stack alignItems="center" sx={{ p: 3, color: 'primary.main' }}><CareIllustration sx={{ maxWidth: 240 }} /><Typography color="text.secondary">No conversations available yet.</Typography></Stack>
        ) : (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '300px minmax(0, 1fr)' }, gridTemplateRows: 'minmax(0, 1fr)', flex: 1, minHeight: 0 }}>
            <List aria-label="Conversations" sx={{ p: 1, minHeight: 0, overflowY: 'auto', borderRight: { md: 1 }, borderColor: { md: 'divider' }, display: { xs: selectedChat ? 'none' : 'block', md: 'block' } }}>
              {availableChats.map(chat => (
                <ListItemButton key={chat.id} selected={chat.id === selectedId} onClick={() => setSelectedId(chat.id)}
                  aria-label={conversationTitle(chat)} sx={{ minHeight: 76, borderRadius: 2, mb: 0.5, transition: 'background-color 160ms', '&.Mui-selected': { bgcolor: 'action.selected', color: 'primary.main' } }}>
                  <Avatar src={chat.otherPartyProfilePicture || undefined} sx={{ width: 36, height: 36, mr: 1.5, bgcolor: 'action.selected', color: 'primary.main', fontSize: 14 }} aria-hidden="true">
                    {conversationTitle(chat).split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase()}
                  </Avatar>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" spacing={1} alignItems="baseline" justifyContent="space-between">
                      <Typography fontWeight={600} noWrap>{conversationTitle(chat)}</Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0, whiteSpace: 'nowrap' }}>{formatChatTime(chat.lastMessageAt)}</Typography>
                    </Stack>
                    <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
                      <Typography variant="body2" color="text.secondary" noWrap>
                        {chat.lastMessage ? `${isOwnMessage({ senderId: chat.lastMessageSenderId }, currentUserId) ? 'You: ' : ''}${chat.lastMessage}` : 'No messages yet.'}
                      </Typography>
                      {chat.unreadMessagesCount > 0 && <Badge badgeContent={chat.unreadMessagesCount} color="primary" aria-label={`${chat.unreadMessagesCount} unread messages`}
                        sx={{ flexShrink: 0, mr: 1.5, '& .MuiBadge-badge': { position: 'static', transform: 'none' } }} />}
                    </Stack>
                    {chat.isActive !== true && <Chip size="small" variant="outlined" label="Conversation closed" sx={{ mt: 0.5 }} />}
                  </Box>
                </ListItemButton>
              ))}
            </List>
            {selectedChat ? (
              <Box sx={{ minHeight: 0, minWidth: 0, overflow: 'hidden' }}><ChatConversation key={selectedChat.id} onBack={() => setSelectedId(null)} chat={selectedChat} title={conversationTitle(selectedChat)}
                role={role} status={status} currentUserId={currentUserId} /></Box>
            ) : (
              <Box sx={{ display: { xs: 'none', md: 'flex' }, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 3, color: 'primary.main' }}>
                <CareIllustration sx={{ maxWidth: 260 }} />
                <Typography color="text.secondary">Select a conversation to view messages.</Typography>
              </Box>
            )}
          </Box>
        )}
      </Paper>
    </Box>
  );
}

export default function ChatPage({ role = 'Patient' }) {
  const { session, version } = useAuth();
  const location = useLocation();
  const currentUserId = useMemo(() => getChatUserId(session?.token), [session?.token]);
  // A new location key (for example from a notification) opens the requested chat again.
  return <ChatWorkspace key={`${role}-${version}-${location.key}`} currentUserId={currentUserId} role={role} />;
}
