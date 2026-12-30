export const isStudent = (user) => ['attendee', 'student'].includes(user?.role?.toLowerCase());
export const isOrganizer = (user) => user?.role?.toLowerCase() === 'organizer';
export const displayName = (user) => user?.email?.split('@')[0] || 'Campus member';
export const seatsLeft = (event, count) => event.capacity === null ? Infinity : Math.max(0, event.capacity - count);
export const eventState = (event, count) => event.status?.toLowerCase() !== 'open' ? 'Closed' : seatsLeft(event, count) === 0 ? 'Full' : 'Open';
export function validateEvent({ title, capacity }, count = 0) {
  if (!title?.trim()) throw new Error('Give your event a title.');
  if (title.trim().length > 200) throw new Error('Keep the title under 201 characters.');
  if (capacity !== '' && capacity !== null && (!Number.isSafeInteger(Number(capacity)) || Number(capacity) < 1 || Number(capacity) > 2147483647)) throw new Error('Capacity must be a whole number between 1 and 2,147,483,647, or blank for unlimited.');
  if (capacity !== '' && capacity !== null && Number(capacity) < count) throw new Error(`Capacity cannot be less than the ${count} existing registrations.`);
  return { title: title.trim(), capacity: capacity === '' || capacity === null ? null : Number(capacity) };
}
export function csvCell(value) {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}
