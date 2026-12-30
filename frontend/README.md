# CampusConnect frontend

React implementation of the supplied Stitch design, using the existing Flask API and Supabase tables. No authentication or sample application data is included. The workspace switcher uses real `users` rows: `attendee`/`student` roles appear under Student, and `organizer` under Organizer.

## Start locally

```powershell
cd C:\CampusConnect\frontend
npm ci
npm run dev
```

Open the local URL printed by Vite (normally http://127.0.0.1:5173). This workspace already has an ignored `.env.local` configured from the backend's existing publishable settings. For a new checkout, copy `.env.example` to `.env.local` and fill in the Supabase URL and publishable key. Never use a service-role or secret key in frontend configuration. Restart Vite after changing environment variables.

## Database guards

The requested SQL editor update was reported by the user. The available Supabase Data API cannot read database catalogs, so the deployed triggers cannot be independently verified here. See [database/registration_guards.sql](database/registration_guards.sql) for the exact script. It installs a unique user/event index; event row locks for concurrent registration; closed/full-event checks; a capacity reduction guard; and transactional registration cleanup on event deletion. It adds no sample rows or tables and does not change RLS. Existing duplicate pairs will cause the unique index creation to fail and roll back the transaction.

When verified active, the database guard serializes registrations, preventing overbooking and duplicate pairs across the existing Flask API and frontend. Until then, the existing Flask route's separate capacity check and insert cannot guarantee this.

## Integration

| Operation | Source |
| --- | --- |
| Browse events | `GET /api/events` on the existing Flask service |
| Register | `POST /api/registrations` with `user_id` and `event_id` |
| Switch user / student details | Supabase `users(id,email,role)` |
| Registration lists and counts | Supabase `registrations(id,user_id,event_id,created_at)` |
| Create, edit, close, delete | Supabase `events` Data API |
| Deregister | Supabase `registrations` Data API |

The Flask backend has no event mutation, user directory, or deregistration routes, so those operations use Supabase directly. Existing grants/RLS must permit the intended no-auth operations; this app does not disable RLS. Switching identities is a demo UI convenience, not authorization.

The verified event schema exposes only `id`, `organizer_id`, `title`, `capacity`, and `status`. The UI does not invent dates, venues, names, phone numbers, categories, or event photographs. It adapts Stitch typography, colors, navigation, cards, tables, and dashboard flows to real columns. Student details use the existing email and UUID.

The app refreshes after writes, every 10 seconds while visible, and on tab focus or reconnection. Supabase Realtime also triggers refresh when the existing project has replication enabled for these tables. Reads of users and registrations paginate beyond Supabase's default row cap. The current Flask event list itself is unpaginated and may need an API change if event volume exceeds its response limit.

Students can browse/search/filter events, inspect details, register, view registrations, switch existing student identities, and deregister with confirmation. Organizers can create/edit events, close registrations, delete with confirmation, see applicants, and export filtered CSV. The app shows loading, empty, stale-data and error states, and pauses writes when data cannot refresh.

## Checks

```powershell
npm test
npx playwright install chromium
npm run test:e2e
npm run build
npm audit
```

Unit tests execute the SQL in an isolated PGlite database. Browser workflow tests intercept requests using isolated fixtures; no test data is served by the app or saved to live Supabase. PGlite serializes statements, so these checks do not establish independent live database session contention. Production writes were not run against live records.

## Deploy to Vercel

Import the GitHub repository into Vercel and set **Root Directory** to `frontend`. The checked-in `vercel.json` sets the Vite framework, `npm ci` install, `npm run build` build, `dist` output, and SPA route rewrite. These are also the settings to enter manually if Vercel does not detect them.

Set these Production (and Preview, if needed) environment variables in Vercel Project Settings before deployment:

| Name | Value |
| --- | --- |
| `VITE_API_URL` | `https://campusconnect-7ju1.onrender.com` |
| `VITE_SUPABASE_URL` | Your existing Supabase project URL (same value as Render `SUPABASE_URL`) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Your existing Supabase publishable key (same value as Render `SUPABASE_PUBLISHABLE_KEY`) |

The two Supabase values are required for the existing direct Data API workflows. Use only the publishable/anon key, never a service-role or secret key. Vite embeds `VITE_*` values in browser JavaScript, so they are public. Redeploy after changing a variable. Keep the HTTPS API URL; the Flask service already permits cross-origin `/api/*` requests. No backend CORS changes are needed for its existing routes.
