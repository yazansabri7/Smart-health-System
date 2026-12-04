import TemporaryAlert from '../../components/layout/TemporaryAlert.jsx';
import { Fragment, useEffect, useRef, useState } from 'react';
import { Alert, Avatar, Box, Button, Chip, CircularProgress, IconButton, Skeleton, Stack, TextField, Typography } from '@mui/material';
import { useForm, useWatch } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import useChatMessages, { useLoadOlderMessages } from '../../hooks/useChatMessages.js';
import { MESSAGES_PAGE_SIZE } from '../../api/chat.js';
import useSendChatMessage from '../../hooks/useSendChatMessage.js';
import MaterialIcon from '../../components/layout/MaterialIcon.jsx';
import { chatMessageSchema } from '../../validations/chatSchema.js';
import useMarkChatRead from '../../hooks/useMarkChatRead.js';
import { isOwnMessage } from '../../services/chatMessages.js';

const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const timeFormatter = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' });
const dayFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

export default function ChatConversation({ chat, title, role = 'Patient', status, currentUserId, onBack }) {
  const messages = useChatMessages(chat.id, role);
  const loadOlder = useLoadOlderMessages(chat.id, role);
  const [noOlderMessages, setNoOlderMessages] = useState(false);
  // The newest message when the conversation first loaded. Only messages after it animate in.
  const [firstLoadedId, setFirstLoadedId] = useState(undefined);
  if (firstLoadedId === undefined && !messages.isPending && messages.data) setFirstLoadedId(messages.data.at(-1)?.id ?? null);
  const scrollBefore = useRef(null);
  const send = useSendChatMessage(role);
  const readError = useMarkChatRead(chat.id, role, status, currentUserId);
  const { register, handleSubmit, reset, control, formState: { errors, isSubmitting } } = useForm({
    resolver: yupResolver(chatMessageSchema), defaultValues: { content: '' }, mode: 'onChange',
  });
  const content = useWatch({ control, name: 'content' });
  const sending = useRef(false);
  const scrollArea = useRef(null);
  const followLatest = useRef(true);
  const connected = status === 'Connected';
  const closed = chat.isActive !== true;
  const pending = send.isPending || isSubmitting;

  // A full first page means there may be older messages.
  const canLoadOlder = !noOlderMessages && (messages.data?.length || 0) >= MESSAGES_PAGE_SIZE;

  useEffect(() => {
    if (scrollBefore.current !== null && scrollArea.current) {
      // Older messages were added at the top: keep the same message in view.
      scrollArea.current.scrollTop = scrollArea.current.scrollHeight - scrollBefore.current;
      scrollBefore.current = null;
      return;
    }
    if (followLatest.current && scrollArea.current) {
      scrollArea.current.scrollTop = scrollArea.current.scrollHeight;
    }
  }, [messages.data]);

  async function handleLoadOlder() {
    const area = scrollArea.current;
    if (!area || loadOlder.isPending || !messages.data?.length) return;
    // Remember how far the top was from the bottom, so the view does not jump.
    scrollBefore.current = area.scrollHeight - area.scrollTop;
    try {
      const older = await loadOlder.mutateAsync(messages.data[0].id);
      if (older.length < MESSAGES_PAGE_SIZE) setNoOlderMessages(true);
      if (older.length === 0) scrollBefore.current = null;
    } catch {
      // The error is shown above the messages; the button stays for a retry.
      scrollBefore.current = null;
    }
  }

  async function handleSend(data) {
    if (sending.current || !connected || closed) return;
    sending.current = true;
    try {
      await send.mutateAsync({ chatId: chat.id, content: data.content });
      reset({ content: '' });
      followLatest.current = true;
      if (scrollArea.current) scrollArea.current.scrollTop = scrollArea.current.scrollHeight;
    } catch {
      // Keep the draft; never automatically retry a possibly delivered message.
    } finally {
      sending.current = false;
    }
  }

  const visibleMessages = (messages.data || []).filter(message => message.chatId === chat.id);
  const firstLoadedIndex = firstLoadedId === null ? -1 : visibleMessages.findIndex(message => message.id === firstLoadedId);

  return (
    // The header, alerts and composer never shrink; only the messages area scrolls.
    <Stack sx={{ minWidth: 0, minHeight: 0, height: '100%', '& > :not([role="log"])': { flexShrink: 0 } }}>
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: 'divider', flexShrink: 0 }}>
        <IconButton aria-label="Back to conversations" onClick={onBack} sx={{ display: { md: 'none' } }}><MaterialIcon name="arrow_back" /></IconButton>
        <Avatar src={chat.otherPartyProfilePicture?.trim() || undefined} sx={{ bgcolor: 'action.selected', color: 'primary.main' }}>{title.charAt(0).toUpperCase()}</Avatar>
        <Box sx={{ minWidth: 0 }}><Typography component="h3" variant="h6" noWrap>{title}</Typography>
          <Typography variant="caption" color="text.secondary">{role === 'Doctor' ? 'Patient conversation' : 'Doctor conversation'}</Typography></Box>
        {closed && <Chip size="small" variant="outlined" label="Conversation closed" />}
      </Stack>
      {messages.isError && <Alert severity="error" action={
        <Button color="inherit" disabled={messages.isFetching} onClick={() => messages.refetch()}>Try again</Button>
      }>Unable to load messages. Please try again.</Alert>}
      {loadOlder.isError && <Alert severity="error">Unable to load older messages. Please try again.</Alert>}
      {messages.isFetching && <Typography variant="body2" color="text.secondary" role="status">Loading message history...</Typography>}
      <Box ref={scrollArea} role="log" aria-label="Conversation messages" aria-live="polite"
        onScroll={() => {
          const area = scrollArea.current;
          followLatest.current = area.scrollHeight - area.scrollTop - area.clientHeight < 80;
          if (area.scrollTop < 40 && canLoadOlder) handleLoadOlder();
        }}
        sx={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', p: { xs: 2, md: 3 }, bgcolor: 'background.default',
          backgroundImage: theme => `radial-gradient(${theme.palette.divider} 1px, transparent 1px)`, backgroundSize: '24px 24px' }}>
        {messages.isPending ? (
          <Stack spacing={1.5} role="status" aria-label="Loading messages">
            <Typography color="text.secondary">Loading messages...</Typography>
            <Skeleton variant="rounded" width="55%" height={44} sx={{ borderRadius: 3 }} />
            <Skeleton variant="rounded" width="40%" height={44} sx={{ borderRadius: 3, alignSelf: 'flex-end' }} />
            <Skeleton variant="rounded" width="60%" height={44} sx={{ borderRadius: 3 }} />
          </Stack>
        ) : !messages.isError && messages.data?.length === 0 ? (
          <Stack alignItems="center" justifyContent="center" spacing={1} sx={{ height: '100%', textAlign: 'center', color: 'text.secondary' }}>
            <MaterialIcon name="chat_bubble_outline" sx={{ fontSize: 48, color: 'primary.main' }} />
            <Typography color="text.secondary">No messages yet.</Typography>
            <Typography variant="body2" color="text.secondary">Send a message to start the conversation.</Typography>
          </Stack>
        ) : (
          <Stack>
            {canLoadOlder && <Button size="small" disabled={loadOlder.isPending} onClick={handleLoadOlder}
              startIcon={loadOlder.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}
              sx={{ alignSelf: 'center', borderRadius: 3 }}>
              {loadOlder.isPending ? 'Loading...' : 'Load older messages'}
            </Button>}
            {visibleMessages.map((message, index) => {
              const mine = isOwnMessage(message, currentUserId);
              const previous = visibleMessages[index - 1];
              const newDay = !previous || new Date(previous.createdAt).toDateString() !== new Date(message.createdAt).toDateString();
              const sameSender = !newDay && previous?.senderId === message.senderId;
              // Only messages that arrive after the first load slide in, not the history or older messages.
              const isNew = firstLoadedId !== undefined && (firstLoadedId === null || firstLoadedIndex >= 0) && index > firstLoadedIndex;
              return (
                <Fragment key={message.id}>
                {newDay && <Typography variant="caption" sx={{ alignSelf: 'center', bgcolor: 'background.paper', px: 1.5, py: 0.5, borderRadius: 2, my: 2 }}>
                  {dayFormatter.format(new Date(message.createdAt))}
                </Typography>}
                <Box sx={{ ...(isNew && { animation: 'messageIn 250ms cubic-bezier(0, 0, 0.2, 1) backwards', '--message-shift': mine ? '12px' : '-12px', '[dir="rtl"] &': { '--message-shift': mine ? '-12px' : '12px' } }), alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: { xs: '90%', md: '75%' }, mt: sameSender ? 0.5 : 2,
                  bgcolor: mine ? 'primary.main' : 'background.paper', color: mine ? 'primary.contrastText' : 'text.primary', px: 1.75, py: 1.25, borderRadius: 3,
                  borderBottomRightRadius: mine ? 4 : undefined, borderBottomLeftRadius: mine ? undefined : 4 }}>
                  <Typography dir="auto" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', unicodeBidi: 'plaintext' }}>{message.content}</Typography>
                  <Typography title={dateFormatter.format(new Date(message.createdAt))} dir="ltr" variant="caption" component="p" sx={{ mt: 0.5, opacity: 0.8, textAlign: 'right' }}>
                    {timeFormatter.format(new Date(message.createdAt))}
                    {mine && <Box component="span" role="img" aria-label={message.isRead === true ? 'Read' : 'Saved, not marked as read'}
                      sx={{ display: 'inline-flex', verticalAlign: 'middle', ml: 1 }}>
                      <MaterialIcon name={message.isRead === true ? 'done_all' : 'done'} sx={{ fontSize: 16 }} />
                    </Box>}
                  </Typography>
                </Box>
                </Fragment>
              );
            })}
          </Stack>
        )}
      </Box>
      {send.isError && <TemporaryAlert key={send.submittedAt} severity="error">{send.error.message}</TemporaryAlert>}
      {readError && <Typography variant="caption" color="text.secondary" role="status">{readError}</Typography>}
      <Stack component="form" noValidate onSubmit={event => handleSubmit(handleSend)(event)} direction="row" spacing={1.5} alignItems="flex-end" sx={{ p: 2, borderTop: 1, borderColor: 'divider', flexShrink: 0 }}>
        <TextField label="Message" {...register('content')} error={!!errors.content} helperText={closed ? 'This conversation is closed.' : errors.content?.message}
          multiline minRows={1} maxRows={4} fullWidth disabled={pending || closed}
          sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }} />
        {/* On xs only the icon is shown, so the text field gets more width. */}
        <Button type="submit" variant="contained" aria-label="Send message" disabled={!connected || closed || pending || !content.trim()}
          startIcon={pending ? <CircularProgress size={18} color="inherit" /> : <MaterialIcon name="send" />}
          sx={{ alignSelf: 'flex-start', flexShrink: 0, whiteSpace: 'nowrap', minHeight: 56, borderRadius: 3, minWidth: { xs: 56, sm: 96 }, px: { xs: 1.5, sm: 2.5 },
            '& .MuiButton-startIcon': { mr: { xs: 0, sm: 1 }, ml: { xs: 0, sm: -0.5 } } }}>
          <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>{pending ? 'Sending...' : 'Send'}</Box>
        </Button>
      </Stack>
    </Stack>
  );
}
