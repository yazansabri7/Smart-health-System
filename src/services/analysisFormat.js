import { parseBackendTimestamp } from './backendTimestamps.js';

const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

// Dates come from the backend in UTC; show them in local time.
export function formatAnalysisDate(value) {
  const date = parseBackendTimestamp(value) ?? new Date(value);
  return Number.isNaN(date.getTime()) ? '' : dateFormatter.format(date);
}

// The backend message is shown as it is. Without one, use a friendly text.
export function getAnalysisError(error, fallback) {
  const message = error?.response?.data?.message;
  if (typeof message === 'string' && message.trim()) return message;
  if (error?.response?.status === 429) return 'Too many requests. Please wait a moment and try again.';
  if (error?.code === 'ECONNABORTED') return 'The analysis is taking too long. Please try again.';
  return fallback;
}
