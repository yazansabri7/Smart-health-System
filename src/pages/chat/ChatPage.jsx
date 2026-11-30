import { useMemo, useState } from 'react';
import { Alert, Avatar, Box, Button, Skeleton, List, ListItemButton, ListItemText, Paper, Stack, Typography } from '@mui/material';
import useAuth from '../../auth/useAuth.js';
import useChats from '../../hooks/useChats.js';
import useChatConnection from '../../hooks/useChatConnection.js';
import { chatService } from '../../services/signalrService.js';
import ChatConversation from './ChatConversation.jsx';
import { getChatUserId } from '../../auth/jwt.js';
import CareIllustration from '../../components/layout/CareIllustration.jsx';

function ChatWorkspace({ currentUserId, role }) {
  const chats = useChats(role);
  const status = useChatConnection(role);
  const [selectedId, setSelectedId] = useState(null);
  const availableChats = (chats.data || []).filter(chat => Number.isSafeInteger(chat.id) && chat.id > 0);
  const selectedChat = availableChats.find(chat => chat.id === selectedId);
  const conversationTitle = chat => {
    const fullName = typeof chat.fullName === 'string' ? chat.fullName.trim() : '';
    return fullName || (role === 'Doctor' ? 'Patient' : 'Doctor');
  };

  return (
    <Box sx={{ height: { xs: '78dvh', md: '80dvh' }, minHeight: 420, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
      <Typography variant="overline" color="text.secondary">{role} workspace</Typography>
      <Typography component="h2" variant="h4" sx={{ fontWeight: 750, mt: 0.5, mb: 1, fontSize: { xs: 26, sm: 32 } }}>Messages</Typography>
      <Typography color="text.secondary" sx={{ px: 3, py: 2, borderBottom: 1, borderColor: 'divider' }}>
        {role === 'Doctor' ? 'Your conversations with your patients.' : 'Your conversations with your doctors.'}
      </Typography>
      <Paper variant="outlined" sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden', borderRadius: 3 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={2} sx={{ mb: 3 }}>
          <Typography component="h3" variant="h6">Conversations</Typography>
          <Stack direction="row" spacing={1} alignItems="center" role="status" aria-label={`Messaging connection: ${status}`}>
            <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: status === 'Connected' ? 'success.main' : status === 'Disconnected' ? 'error.main' : 'warning.main' }} />
            <Typography variant="caption" color="text.secondary">{status}</Typography>
          </Stack>
        </Stack>
        {status === 'Disconnected' && <Alert severity="warning" sx={{ mb: 2 }} action={
          <Button color="inherit" onClick={() => chatService.connectChat().catch(() => {})}>Reconnect</Button>
        }>Chat is disconnected. Reconnect to send messages.</Alert>}
        {chats.isPending ? <Stack spacing={2} sx={{ p: 3 }} aria-label="Loading conversations">{[1, 2, 3].map(row => <Skeleton key={row} variant="rounded" height={64} />)}</Stack> : chats.isError ? (
          <Alert severity="error" action={<Button color="inherit" onClick={() => chats.refetch()} disabled={chats.isFetching}>Try again</Button>}>
            Unable to load conversations. Please try again.
          </Alert>
        ) : availableChats.length === 0 ? (
          <Stack alignItems="center" sx={{ p: 3, color: 'primary.main' }}><CareIllustration sx={{ maxWidth: 240 }} /><Typography color="text.secondary">No conversations available yet.</Typography></Stack>
        ) : (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '300px minmax(0, 1fr)' }, flex: 1, minHeight: 0 }}>
            <List aria-label="Conversations" sx={{ p: 1, minHeight: 0, overflowY: 'auto', borderRight: { md: 1 }, borderColor: { md: 'divider' }, display: { xs: selectedChat ? 'none' : 'block', md: 'block' } }}>
              {availableChats.map(chat => (
                <ListItemButton key={chat.id} selected={chat.id === selectedId} onClick={() => setSelectedId(chat.id)}
                  aria-label={conversationTitle(chat)} sx={{ minHeight: 76, borderRadius: 2, mb: 0.5, transition: 'background-color 160ms', '&.Mui-selected': { bgcolor: 'action.selected', color: 'primary.main' } }}>
                  <Avatar sx={{ width: 36, height: 36, mr: 1.5, bgcolor: 'action.selected', color: 'primary.main', fontSize: 14 }} aria-hidden="true">{conversationTitle(chat).charAt(0).toUpperCase()}</Avatar>
                  <ListItemText primary={conversationTitle(chat)} slotProps={{ primary: { fontWeight: 600, noWrap: true } }} />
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
  const currentUserId = useMemo(() => getChatUserId(session?.token), [session?.token]);
  return <ChatWorkspace key={`${role}-${version}`} currentUserId={currentUserId} role={role} />;
}
