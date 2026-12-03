import { api } from './client.js';
import { compareBackendTimestamps, parseBackendTimestamp } from '../services/backendTimestamps.js';

export async function deleteReading(readingId, client = api) {
  if (!Number.isSafeInteger(readingId) || readingId <= 0) {
    throw new Error('Unable to identify the selected reading.');
  }
  // A successful DELETE may have no response body (for example HTTP 204).
  await client.delete(`/Readings/my/${readingId}`);
}

export const READINGS_PAGE_SIZE = 20;

function validatePagination(page, pageSize) {
  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 200) {
    throw new Error('Page must be 1 or more and page size between 1 and 200.');
  }
}

export async function getMyReadings({ signal, page = 1, pageSize = READINGS_PAGE_SIZE } = {}, client = api) {
  validatePagination(page, pageSize);
  const response = await client.get('/Readings/my', { signal, params: { page, pageSize } });
  if (response.data?.success !== true || !Array.isArray(response.data.data)) {
    throw new Error('Unable to load your readings. Please try again.');
  }
  return response.data.data;
}

export async function getPatientReadings(patientId, { signal, page = 1, pageSize = READINGS_PAGE_SIZE } = {}, client = api) {
  validatePagination(page, pageSize);
  const response = await client.get(`/Readings/patient/${patientId}`, { signal, params: { page, pageSize } });
  if (response.data?.success !== true || !Array.isArray(response.data.data)) {
    throw new Error('Unable to load the readings. Please try again.');
  }
  return response.data.data;
}

export function selectReadingPages(data) {
  const seen = new Set();
  return data.pages.flat().filter(reading => {
    if (seen.has(reading.id)) return false;
    seen.add(reading.id);
    return true;
  });
}

// Cover the complete 30-day window without scanning an unbounded history.
export async function getDashboardReadings({ signal, now = Date.now() } = {}, client = api) {
  const cutoff = new Date(now - 30 * 86400000).toISOString();
  const upper = new Date(now).toISOString();
  const readings = new Map();
  const seen = new Set();
  for (let page = 1; page <= 50; page++) {
    signal?.throwIfAborted();
    const batch = await getMyReadings({ signal, page, pageSize: 200 }, client);
    signal?.throwIfAborted();
    let reachedBoundary = false;
    let newIds = 0;
    for (const reading of batch) {
      if (!seen.has(reading.id)) { seen.add(reading.id); newIds++; }
      if (!parseBackendTimestamp(reading.timestamp)) continue;
      if (compareBackendTimestamps(reading.timestamp, cutoff) < 0) reachedBoundary = true;
      else if (compareBackendTimestamps(reading.timestamp, upper) <= 0 && !readings.has(reading.id)) readings.set(reading.id, reading);
    }
    if (batch.length < 200 || reachedBoundary) {
      return [...readings.values()].sort((first, second) => compareBackendTimestamps(second.timestamp, first.timestamp) || second.id - first.id);
    }
    if (newIds === 0) throw new Error('Reading pagination did not advance. Please try again.');
  }
  throw new Error('The complete 30-day dashboard exceeds the loading limit. Please use Reading History.');
}

export async function updateReading({ readingId, readingType, systolic, diastolic, glucoseLevel }, client = api) {
  if (!Number.isSafeInteger(readingId) || readingId <= 0) {
    throw new Error('Unable to identify the selected reading.');
  }
  const data = {};
  if (readingType === 'pressure' || readingType === 'both') {
    data.systolic = systolic;
    data.diastolic = diastolic;
  }
  if (readingType === 'glucose' || readingType === 'both') {
    data.glucoseLevel = glucoseLevel;
  }
  // PATCH preserves omitted measurements according to the confirmed contract.
  const response = await client.patch(`/Readings/my/${readingId}`, data);
  if (response.data?.success === false) {
    throw new Error('Unable to update your reading. Please try again.');
  }
  return response.data;
}

export async function addReading({ readingType, systolic, diastolic, glucoseLevel }, client = api) {
  // Keep the form independent of how the backend groups measurement endpoints.
  const data = {};
  if (readingType === 'pressure' || readingType === 'both') {
    data.systolic = systolic;
    data.diastolic = diastolic;
  }
  if (readingType === 'glucose' || readingType === 'both') {
    data.glucoseLevel = glucoseLevel;
  }
  const response = await client.post('/Readings/my', data);
  if (response.data?.success === false) {
    throw new Error('Unable to save your reading. Please try again.');
  }
  return response.data;
}
