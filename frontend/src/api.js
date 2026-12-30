import { createClient } from '@supabase/supabase-js';
import { validateEvent } from './domain';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const configured = Boolean(url && key);
export const db = configured ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }) : null;
const base = (import.meta.env.VITE_API_URL || 'https://campusconnect-7ju1.onrender.com').replace(/\/$/, '');

function check(result) {
  if (result.error) {
    const { code, message } = result.error;
    if (code === '23505') throw new Error('You are already registered for this event.');
    if (code === 'PT409') throw new Error(message || 'This event is full or closed. Refresh and try again.');
    if (code === '23503') throw new Error('This record is still referenced by another record. The database guard may need to be installed.');
    if (code === '42501') throw new Error('The database does not permit this operation. Check the existing Supabase policies.');
    throw new Error(message || 'The database request failed.');
  }
  return result.data;
}
async function api(path, options = {}) {
  const response = await fetch(`${base}${path}`, { ...options, signal: AbortSignal.timeout(65000), headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...options.headers } });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || `The API returned ${response.status}. Please try again.`);
  return data;
}
// Paginate explicitly: Supabase's default row limit must not undercount seats.
async function all(table, fields, order = 'id') {
  const rows = [];
  for (let start = 0; ; start += 500) {
    const page = check(await db.from(table).select(fields).order(order).range(start, start + 499));
    rows.push(...page);
    if (page.length < 500) return rows;
  }
}
export async function loadSnapshot() {
  if (!db) throw new Error('Add your Supabase URL and publishable key to frontend/.env.local, then restart Vite.');
  const [events, users, registrations] = await Promise.all([
    api('/api/events'), all('users', 'id,email,role'), all('registrations', 'id,user_id,event_id,created_at'),
  ]);
  if (!Array.isArray(events)) throw new Error('The events API returned an unexpected response.');
  return { events, users, registrations };
}
export const register = (userId, eventId) => api('/api/registrations', { method: 'POST', body: JSON.stringify({ user_id: userId, event_id: eventId }) });
export const loadMyRegistrations = (userId) => api(`/api/me/registrations?user_id=${encodeURIComponent(userId)}`);
export const loadAttendees = (eventId) => api(`/api/events/${encodeURIComponent(eventId)}/registrations`);
export async function deregister(registration, userId) {
  if (!registration?.id || !userId) throw new Error('A valid registration and student are required. Refresh and try again.');
  return api(`/api/registrations/${encodeURIComponent(registration.id)}?user_id=${encodeURIComponent(userId)}`, { method: 'DELETE' });
}
export async function saveEvent(form, organizerId, eventId, count = 0) {
  if (!db) throw new Error('Supabase is not configured. Set the Vercel Supabase environment variables and redeploy.');
  const values = validateEvent(form, count);
  const query = eventId
    ? db.from('events').update(values).eq('id', eventId).eq('organizer_id', organizerId)
    : db.from('events').insert({ ...values, id: crypto.randomUUID(), organizer_id: organizerId, status: 'open' });
  const rows = check(await query.select());
  if (!rows.length) throw new Error('The event could not be saved. Check the selected organizer and database policies.');
  return rows[0];
}
export async function closeEvent(eventId, organizerId) {
  if (!db) throw new Error('Supabase is not configured. Set the Vercel Supabase environment variables and redeploy.');
  const rows = check(await db.from('events').update({ status: 'closed' }).eq('id', eventId).eq('organizer_id', organizerId).select('id'));
  if (!rows.length) throw new Error('The event could not be closed. Refresh and try again.');
}
export async function deleteEvent(eventId, organizerId) {
  if (!db) throw new Error('Supabase is not configured. Set the Vercel Supabase environment variables and redeploy.');
  // The database trigger removes registrations in the same transaction.
  const rows = check(await db.from('events').delete().eq('id', eventId).eq('organizer_id', organizerId).select('id'));
  if (!rows.length) throw new Error('The event could not be deleted. Refresh and try again.');
}
