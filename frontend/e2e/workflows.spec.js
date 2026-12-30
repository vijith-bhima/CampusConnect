import { test, expect } from '@playwright/test';

// Only the test browser sees these isolated fixtures. The application ships no dummy data.
const org = { id: '00000000-0000-4000-8000-000000000001', email: 'organizer@test.invalid', role: 'organizer' };
const student = { id: '00000000-0000-4000-8000-000000000002', email: 'student@test.invalid', role: 'attendee' };
const other = { id: '00000000-0000-4000-8000-000000000003', email: 'other@test.invalid', role: 'attendee' };
const eid = '00000000-0000-4000-8000-000000000004';
let data;
test.beforeEach(async ({ page }) => {
  data = { users: [org, student, other], events: [{ id: eid, organizer_id: org.id, title: 'Test campus gathering', capacity: 1, status: 'open' }], registrations: [] };
  const respond = async (route) => {
    const request = route.request(); const url = new URL(request.url()); const method = request.method();
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST,PATCH,DELETE,OPTIONS', 'access-control-allow-headers': '*' };
    if (method === 'OPTIONS') return route.fulfill({ status: 200, headers });
    let result; let status = 200;
    if (url.pathname === '/api/events') result = data.events;
    else if (url.pathname === '/api/registrations' && method === 'POST') {
      const body = request.postDataJSON(); const event = data.events.find((e) => e.id === body.event_id);
      if (data.registrations.some((r) => r.user_id === body.user_id && r.event_id === body.event_id)) { status = 409; result = { error: 'Already registered' }; }
      else if (event.status !== 'open' || event.capacity !== null && data.registrations.filter((r) => r.event_id === event.id).length >= event.capacity) { status = 409; result = { error: 'Event is full or closed' }; }
      else { result = { ...body, id: crypto.randomUUID(), created_at: new Date().toISOString() }; data.registrations.push(result); status = 201; }
    } else if (url.pathname.startsWith('/api/registrations/') && method === 'DELETE') {
      const id = url.pathname.split('/').pop();
      const studentId = url.searchParams.get('user_id');
      const registration = data.registrations.find((r) => r.id === id && r.user_id === studentId);
      if (!registration) { status = 404; result = { error: 'Registration not found' }; }
      else { result = registration; data.registrations = data.registrations.filter((r) => r.id !== id); }
    } else {
      const table = url.pathname.split('/').pop();
      if (!(table in data)) return route.fulfill({ status: 404, headers, json: { error: 'Unknown route' } });
      const matching = (row) => [...url.searchParams].every(([key, value]) => !value.startsWith('eq.') || String(row[key]) === value.slice(3));
      if (method === 'GET') result = data[table].filter(matching);
      else if (method === 'POST') { result = [request.postDataJSON()]; data[table].push(...result); }
      else if (method === 'PATCH') { result = data[table].filter(matching); for (const row of result) Object.assign(row, request.postDataJSON()); }
      else if (method === 'DELETE') { result = data[table].filter(matching); data[table] = data[table].filter((r) => !matching(r)); if (table === 'events') data.registrations = data.registrations.filter((r) => !result.some((e) => e.id === r.event_id)); }
    }
    await route.fulfill({ status, headers, json: result });
  };
  await page.route('**/api/**', respond);
  await page.route('**/rest/v1/**', respond);
  await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 15000 });
  await expect(page.getByRole('heading', { name: /Your campus\./ })).toBeVisible();
});

test('student registration, full capacity, user switching, and cancellation', async ({ page }) => {
  await page.getByRole('button', { name: 'Register now', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'You’re registered' })).toBeVisible();
  await expect(page.getByText('0 seats left', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /My Registrations/ }).click();
  await expect(page.getByRole('button', { name: 'Cancel registration', exact: true })).toBeVisible();
  await page.getByLabel('Current user').selectOption(other.id);
  await expect(page.getByRole('button', { name: 'Event full' })).toBeDisabled();
  await page.getByLabel('Current user').selectOption(student.id);
  await page.getByRole('button', { name: 'Cancel registration', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm deregistration', exact: true }).click();
  await expect(page.getByText('1 seats left', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Register now', exact: true })).toBeEnabled();
});

test('organizer creates, edits, views applicants, closes, and deletes events', async ({ page }) => {
  await page.getByRole('button', { name: 'Register now', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'You’re registered' })).toBeVisible();
  await page.getByRole('button', { name: 'Organizer', exact: true }).click();
  await page.getByRole('button', { name: 'All Events', exact: true }).click();
  await page.getByRole('button', { name: 'Manage event' }).click();
  await expect(page.getByRole('cell').filter({ hasText: student.email })).toBeVisible();
  await page.getByRole('button', { name: 'Edit event', exact: true }).click();
  await page.getByLabel('Event title').fill('Updated campus gathering');
  await page.getByLabel('Seat capacity').fill('2');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: 'Updated campus gathering' })).toBeVisible();
  await page.getByRole('button', { name: 'Close event', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Close event', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Close event', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Delete event', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete event', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'No events yet' }).first()).toBeVisible();
  expect(data.registrations).toHaveLength(0);
  await page.getByRole('button', { name: 'Create event', exact: true }).last().click();
  await page.getByLabel('Event title').fill('New campus workshop');
  await page.getByLabel('Seat capacity').fill('20');
  await page.getByRole('button', { name: 'Publish event' }).click();
  await page.getByRole('button', { name: 'All Events', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'New campus workshop' })).toBeVisible();
  expect(data.events[0].organizer_id).toBe(org.id);
});

test('search, empty states, and automatic updates', async ({ page }) => {
  await page.getByLabel('Search events').fill('missing event');
  await expect(page.getByRole('heading', { name: 'No matching events' })).toBeVisible();
  await page.getByLabel('Search events').fill('');
  await page.route('**/api/events', (route) => route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: [{ ...data.events[0], status: 'closed' }] }));
  await page.getByRole('button', { name: 'Refresh data' }).click();
  await expect(page.getByRole('button', { name: 'Registration closed' })).toBeDisabled({ timeout: 10000 });
});

test('API failures surface errors and do not report false success', async ({ page }) => {
  await page.route('**/api/registrations', (route) => route.fulfill({ status: 409, headers: { 'access-control-allow-origin': '*' }, json: { error: 'The last seat was just taken.' } }));
  await page.getByRole('button', { name: 'Register now', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('The last seat was just taken.');
  expect(data.registrations).toHaveLength(0);
});

test('mobile navigation and dialogs fit the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('button', { name: /My Registrations/ }).click();
  await expect(page.getByRole('heading', { name: 'Your next experience is waiting' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/mobile.png', fullPage: true });
});
