# CampusConnect API

Flask backend for campus events and registrations, using an existing Supabase project. This repository contains the API only; no frontend or database migrations are included.

## Local setup

Use Python 3.14.6 (also selected for Render and CI). From the repository root in PowerShell:

```powershell
python -m venv .venv
.venv/Scripts/python.exe -m pip install -r backend/requirements.txt
Copy-Item backend/.env.example backend/.env
# Edit backend/.env with your Supabase project values.
.venv/Scripts/python.exe backend/app.py
```

If `backend/.env` already exists, keep it instead of copying over it. On macOS/Linux use `.venv/bin/python` and `cp` instead. The local server listens at http://127.0.0.1:5000. `PORT` can override the port. Gunicorn is used on Linux/Render; the local Flask server is for development.

Required environment variables:

| Variable | Value |
| --- | --- |
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Your project's publishable key |

Local configuration is loaded from `backend/.env`; environment variables take precedence. Never commit `.env` or replace the publishable key with a service-role/secret key to bypass database permissions.

Run the tests without real credentials or database access:

```powershell
.venv/Scripts/python.exe -m unittest discover -s backend -v
.venv/Scripts/python.exe -m pip check
```

## Upload to GitHub

From the project root, initialize Git if needed, review the file list, and commit:

```powershell
git init -b main
git add .
git diff --cached --name-only
git commit -m "Prepare CampusConnect API for Render"
```

Create an empty GitHub repository, then replace the URL below with its actual URL:

```powershell
git remote add origin https://github.com/YOUR-USERNAME/CampusConnect.git
git push -u origin main
```

The `.gitignore` excludes local credentials, virtual environments, caches, IDE settings, and generated agent tooling. Keep `.github/workflows/ci.yml`, `backend/.env.example`, and the root configuration files. When using GitHub's browser uploader, upload only these source/configuration files; `.gitignore` does not filter a manually selected folder upload.

GitHub Actions installs dependencies, runs unit tests, and starts Gunicorn on Linux to check `/health` with placeholder credentials. No GitHub secrets are needed for these checks.

## Deploy on Render

1. Push this repository to GitHub.
2. In Render, create a **Blueprint**, connect the repository, and select the root `render.yaml`.
3. Supply `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` when prompted. Use your existing Supabase project; the Blueprint does not create or migrate a database.
4. Deploy and check the build and runtime logs.
5. Request `https://YOUR-SERVICE.onrender.com/health` and confirm `{"status":"ok"}`. Then request `/api/events` to verify database access separately.

For a manually created **Web Service**, use these equivalent settings:

| Setting | Value |
| --- | --- |
| Runtime | Python |
| Root Directory | Leave blank (repository root) |
| Build Command | `pip install -r backend/requirements.txt` |
| Start Command | `gunicorn --chdir backend app:app --bind 0.0.0.0:$PORT --workers 1 --access-logfile - --error-logfile -` |
| Health Check Path | `/health` |
| Environment | Both Supabase variables listed above |

The Blueprint selects the free plan. Python is pinned in `.python-version`; remove any conflicting `PYTHON_VERSION` override from Render settings. `/health` checks the running application only, not Supabase availability or database permissions.

Configuration follows Render's [Flask deployment guide](https://render.com/docs/deploy-flask), [Python version guide](https://render.com/docs/python-version), and [Blueprint specification](https://render.com/docs/blueprint-spec).

## Database requirements and production limits

The existing database must expose these tables through the Supabase Data API:

| Table | Required columns |
| --- | --- |
| `users` | `id` (UUID) |
| `events` | `id` (UUID), `organizer_id`, `title`, `capacity` (nullable integer), `status` |
| `registrations` | `id` (UUID), `user_id` (UUID), `event_id` (UUID), `created_at` (timestamp) |

`registrations.user_id` and `registrations.event_id` need foreign keys to their respective tables. The event foreign key is also required for the nested event query. Enforce a unique constraint on `(user_id, event_id)` to prevent simultaneous duplicate registrations. An event accepts registrations when `status` is `open`; a null capacity means unlimited capacity.

Database schema and row-level security policies were not available for verification. The publishable client operates without a user session, so existing grants and RLS policies must support the intended operations. Do not disable RLS just to make deployment work.

This API currently trusts caller-supplied user IDs and has no authentication or organizer authorization. It allows cross-origin API requests from any origin. Treat it as a demo until authentication and access controls are implemented; do not expose real attendee data. The capacity check and insert are separate database operations, so strict capacity enforcement requires a database transaction/function or trigger that serializes registrations for each event. The application recognizes database conflict code `PT409`, but no such database function/trigger is included here.

## Routes

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/` | API information |
| GET | `/health` | Application liveness |
| GET | `/api/events` | List events |
| GET | `/api/events/<event_id>` | Event details |
| POST | `/api/registrations` | Register with JSON `user_id` and `event_id` UUIDs |
| GET | `/api/me/registrations?user_id=<uuid>` | List registrations for the supplied user ID |
| GET | `/api/events/<event_id>/registrations` | List an event's registrations |
