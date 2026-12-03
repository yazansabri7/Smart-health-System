import { api } from './client.js';

export const chatKeys = {
  chats: (version, role = 'Patient') => [role === 'Doctor' ? 'doctorChats' : 'patientChats', version],
  messageScope: (version, role = 'Patient') => [role === 'Doctor' ? 'doctorChatMessages' : 'chatMessages', version],
  messages: (version, chatId, role = 'Patient') => [...chatKeys.messageScope(version, role), chatId],
  receipts: (version, chatId, role = 'Patient') => ['chatReadReceipts', role, version, chatId],
  // The total sent by the hub's UpdateUnreadCount event.
  unread: (version, role = 'Patient') => ['chatUnreadCount', role, version],
};

function unwrap(response) {
  if (response.data?.success !== true || !Array.isArray(response.data.data)) {
    throw new Error('Unable to load your conversation. Please try again.');
  }
  return response.data.data;
}

export async function getPatientChats({ signal } = {}, client = api) {
  return unwrap(await client.get('/Patient/Chat', { signal }));
}

export const MESSAGES_PAGE_SIZE = 50;

// "before" is the id of the oldest loaded message; the answer is the older page.
function messagePage({ signal, before }) {
  if (before == null) return { signal };
  return { signal, params: { before, take: MESSAGES_PAGE_SIZE } };
}

export async function getChatMessages(chatId, { signal, before } = {}, client = api) {
  if (!Number.isSafeInteger(chatId) || chatId <= 0) throw new Error('Select a valid conversation.');
  return unwrap(await client.get(`/Patient/Chat/${chatId}/Messages`, messagePage({ signal, before })));
}

export async function getDoctorChats({ signal } = {}, client = api) {
  return unwrap(await client.get('/Doctor/Chat', { signal }));
}

export async function getDoctorChatMessages(chatId, { signal, before } = {}, client = api) {
  if (!Number.isSafeInteger(chatId) || chatId <= 0) throw new Error('Select a valid conversation.');
  return unwrap(await client.get(`/Doctor/Chat/${chatId}/Messages`, messagePage({ signal, before })));
}
