# Remote Employee Activity Tracker — Backend

Express.js + PostgreSQL API for a remote employee monitoring agent: device
registration, random "are-you-there" pings with screenshot capture, and
periodic active-window logging.

## Stack

- Node.js / Express 4
- PostgreSQL (`pg`, raw parameterized SQL — no ORM)
- `jsonwebtoken` for client session tokens
- `multer` for screenshot uploads (local disk by default)
- `helmet`, `cors`, `express-rate-limit`, `morgan` for baseline hardening

## Setup

```bash
npm install
cp .env.example .env   # fill in DATABASE_URL, SESSION_TOKEN_SECRET, ADMIN_API_KEY
npm run db:migrate     # applies db/schema.sql
npm run dev            # or `npm start`
```

## Auth model

- **Client APIs** (`/api/client/*`, except `/register`): `Authorization: Bearer <session_token>`.
  The token is a JWT issued at registration, scoped to one
  `(employee_id, device_identifier)` pair. Every request re-checks
  `device_mappings`, so deleting a device's mapping row revokes access
  immediately, even for unexpired tokens.
- **Admin APIs** (`/api/admin/*`): `x-admin-api-key: <ADMIN_API_KEY>` shared
  secret. This is intentionally minimal for an MVP — replace with real
  admin-user auth (JWT/OAuth session + roles) before production.

## API reference

### Client-facing

**`POST /api/client/register`**
Body: `{ "registration_token": "...", "device_identifier": "..." }`
Redeems a one-time registration token, maps the device, returns a session token.
```json
{ "session_token": "...", "employee": { "id": 1, "name": "...", "email": "..." } }
```

**`POST /api/client/ping-response`** (auth required, `multipart/form-data`)
Fields: `status` (`success`|`missed`|`failed`), `response_time_seconds`, `screenshot` (file, required when `status=success`).

**`POST /api/client/activity`** (auth required)
Body: `{ "active_app_name": "VS Code" }`

### Admin-facing

**`GET /api/admin/employees`** — employees + latest device + current foreground app + computed live status (`active`/`idle`/`offline`, based on `ACTIVE_THRESHOLD_MINUTES` / `IDLE_THRESHOLD_MINUTES`).

**`POST /api/admin/generate-token`**
Body: `{ "name": "...", "email": "..." }` → creates the employee record and returns a fresh `registration_token`.

**`GET /api/admin/pings-history`** — per-employee success/missed/failed counts and success rate.

**`GET /api/admin/screenshots?page=1&limit=20`** — paginated feed of pings with screenshots, newest first.

**`GET /api/admin/activity-summary?hours=24&employee_id=3`** — app-usage breakdown (ping counts + percentages) over the trailing window, optionally scoped to one employee.

## Project layout

```
db/schema.sql          DDL for employees, device_mappings, pings, activity_logs
db/pool.js             pg Pool + query helper
scripts/migrate.js     applies schema.sql
src/config             env var loading/validation
src/middleware         auth.js, upload.js, errorHandler.js, asyncHandler.js
src/controllers        client.controller.js, admin.controller.js
src/routes             client.routes.js, admin.routes.js
uploads/screenshots    local screenshot storage (swap upload.js's multer
                        storage engine for S3/GCS in production)
```

## Notes for production hardening

- Swap the admin shared-secret for real authenticated admin users + RBAC.
- Swap `multer.diskStorage` in `src/middleware/upload.js` for a cloud storage engine (e.g. `multer-s3`).
- Add a background job to flip `employees.status` to `offline` after prolonged inactivity if you rely on the stored column instead of `computed_status`.
- Put the app behind HTTPS/a reverse proxy; `helmet` alone does not terminate TLS.
