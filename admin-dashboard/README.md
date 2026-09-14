# Activity Tracker — Admin Dashboard

A single-page admin dashboard for the Remote Employee Activity Tracker.
Plain HTML/CSS/JS — no build step, no framework — using Tailwind (Play CDN)
for styling and Chart.js for the activity breakdown chart.

## Running it

This is a static site; any static file server works. Opening `index.html`
directly via `file://` also works for everything except the browser's
`fetch()` CORS handling in some setups, so a real server is recommended:

```bash
cd admin-dashboard
npx serve .
# or: python -m http.server 8080
```

On first load it prompts for **Backend URL** and **Admin API key** (Settings
modal, gear icon) — these map directly to the backend's `DATABASE_URL`-adjacent
`x-admin-api-key` auth described in the [server README](../README.md). Both
are stored in `localStorage`, not sent anywhere else.

## Layout

```
index.html              markup shell, one <section> per dashboard feature
styles.css               status-dot pulse, screenshot hover-zoom, scrollbars
js/
  config.js               localStorage-backed settings (API URL + admin key)
  api.js                  fetch wrapper + one function per backend endpoint
  utils.js                escaping, relative-time, date formatting, initials
  theme.js                dark/light toggle (persisted, respects OS preference)
  toast.js                small "Copied!" / status toasts
  settings.js              settings modal + connection-status pill + error banner
  sections/
    statusGrid.js          #1 Live Status Grid
    employeeManagement.js  #2 Employee & Token Management
    pingTracker.js         #3 Surprise Ping Tracker
    screenshotsGallery.js  #4 Screenshots Gallery + lightbox
    activityChart.js       #5 Activity Charts (Chart.js doughnut + bars)
  main.js                 bootstraps every section, owns the polling loop
```

Each section is a plain object with its own `render()`/`refresh()` — no
shared framework state. `main.js` is the only file that knows about all of
them, calling each section's `refresh()` on load and wiring the 20-second
status-grid poll.

## Section notes

1. **Live Status Grid** — polls `GET /api/admin/employees` every 20s.
   Status color comes from the backend's `computed_status` (`active` = green
   pulsing dot, `idle` = amber, `offline` = red), not just whatever the
   client last reported — see the backend's `ACTIVE_THRESHOLD_MINUTES` /
   `IDLE_THRESHOLD_MINUTES`. `current_activity` is the employee's latest
   `active_app_name` from `activity_logs`.

2. **Employee & Token Management** — `POST /api/admin/generate-token`
   creates the employee and its token in one call. The token is shown
   **once**, in a session-only list (`EmployeeManagement.tokens`, not
   persisted) — the backend nulls it out the moment it's redeemed, so
   there's no way to fetch it again later. Copy it immediately.

3. **Surprise Ping Tracker** — reads `GET /api/admin/pings-history` and
   sorts **worst compliance first** so problem cases surface without
   scrolling; employees with zero checks so far sort to the bottom instead
   of being mistaken for a 0% score.

4. **Screenshots Gallery** — paginated via `GET /api/admin/screenshots`
   (`Load more` fetches the next page and appends). Screenshot URLs come
   back backend-relative (e.g. `/uploads/screenshots/x.png`) and are
   resolved against the configured backend URL. Click a card for a
   full-size lightbox; hover for the CSS zoom effect.

5. **Activity Charts** — `GET /api/admin/activity-summary` with an
   employee filter (populated from the same employee list the status grid
   already fetched) and a time-range filter (24h / 7d / 30d). Rendered as
   both a Chart.js doughnut and Tailwind-styled bars in the legend, so the
   breakdown is scannable even without the chart.

## Testing notes

Verified with Playwright against a fixture-backed mock of the 5 admin
endpoints (exact response shapes copied from
`src/controllers/admin.controller.js`): zero console/page errors, all five
sections render their fixture data, add-employee → token-appears works,
lightbox open/close works, and the theme toggle works in both directions.
