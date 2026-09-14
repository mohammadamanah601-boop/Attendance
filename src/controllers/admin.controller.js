const db = require('../../db/pool');
const ApiError = require('../utils/ApiError');
const config = require('../config');
const { generateRegistrationToken } = require('../utils/tokens');

// GET /api/admin/employees
// Lists every employee with their most recent device, current foreground
// app, and a computed live status derived from recent activity/ping
// timestamps (not just the last value the client happened to push).
const listEmployees = async (req, res) => {
  const { rows } = await db.query(
    `SELECT
        e.id, e.name, e.email, e.status AS reported_status, e.created_at,
        dm.device_identifier, dm.registered_at AS device_registered_at,
        al.active_app_name AS current_activity,
        GREATEST(al.last_activity_at, p.last_ping_at) AS last_seen_at,
        CASE
          WHEN GREATEST(al.last_activity_at, p.last_ping_at) IS NULL THEN 'offline'
          WHEN GREATEST(al.last_activity_at, p.last_ping_at) >= now() - ($1 || ' minutes')::interval THEN 'active'
          WHEN GREATEST(al.last_activity_at, p.last_ping_at) >= now() - ($2 || ' minutes')::interval THEN 'idle'
          ELSE 'offline'
        END AS computed_status
     FROM employees e
     LEFT JOIN LATERAL (
        SELECT device_identifier, registered_at
          FROM device_mappings
         WHERE employee_id = e.id
         ORDER BY registered_at DESC
         LIMIT 1
     ) dm ON true
     LEFT JOIN LATERAL (
        SELECT active_app_name, recorded_at AS last_activity_at
          FROM activity_logs
         WHERE employee_id = e.id
         ORDER BY recorded_at DESC
         LIMIT 1
     ) al ON true
     LEFT JOIN LATERAL (
        SELECT MAX(COALESCE(responded_at, triggered_at)) AS last_ping_at
          FROM pings WHERE employee_id = e.id
     ) p ON true
     ORDER BY e.created_at DESC`,
    [config.activeThresholdMinutes, config.idleThresholdMinutes]
  );

  res.json({ employees: rows });
};

// POST /api/admin/generate-token
// Creates a new employee record with a fresh single-use registration
// token that gets handed to them to pair the desktop client.
const generateToken = async (req, res) => {
  const { name, email } = req.body;

  if (!name || !email) {
    throw new ApiError(400, 'name and email are required');
  }

  const registrationToken = generateRegistrationToken();

  try {
    const { rows } = await db.query(
      `INSERT INTO employees (name, email, registration_token, status)
       VALUES ($1, $2, $3, 'offline')
       RETURNING id, name, email, registration_token, status, created_at`,
      [name, email, registrationToken]
    );
    res.status(201).json({ employee: rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      throw new ApiError(409, 'An employee with that email already exists');
    }
    throw err;
  }
};

// GET /api/admin/pings-history
// Aggregate success/miss/failure counts per employee across all
// random pop-up pings.
const pingsHistory = async (req, res) => {
  const { rows } = await db.query(
    `SELECT
        e.id AS employee_id, e.name, e.email,
        COUNT(p.id) AS total_pings,
        COUNT(*) FILTER (WHERE p.response_status = 'success') AS success_count,
        COUNT(*) FILTER (WHERE p.response_status = 'missed') AS missed_count,
        COUNT(*) FILTER (WHERE p.response_status = 'failed') AS failed_count,
        ROUND(
          COUNT(*) FILTER (WHERE p.response_status = 'success')::numeric
          / NULLIF(COUNT(p.id), 0) * 100, 2
        ) AS success_rate_percent
     FROM employees e
     LEFT JOIN pings p ON p.employee_id = e.id
     GROUP BY e.id, e.name, e.email
     ORDER BY e.name`
  );

  res.json({ pings_summary: rows });
};

// GET /api/admin/screenshots?page=1&limit=20
// Paginated feed of every ping that has a screenshot attached, newest first.
const screenshots = async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
  const offset = (page - 1) * limit;

  const { rows } = await db.query(
    `SELECT p.id, p.employee_id, e.name AS employee_name, p.screenshot_url,
            p.triggered_at, p.responded_at, p.response_status
       FROM pings p
       JOIN employees e ON e.id = p.employee_id
      WHERE p.screenshot_url IS NOT NULL
      ORDER BY p.triggered_at DESC
      LIMIT $1 OFFSET $2`,
    [limit, offset]
  );

  const { rows: countRows } = await db.query(
    `SELECT COUNT(*)::int AS total FROM pings WHERE screenshot_url IS NOT NULL`
  );
  const total = countRows[0].total;

  res.json({
    screenshots: rows,
    pagination: { page, limit, total, total_pages: Math.ceil(total / limit) },
  });
};

// GET /api/admin/activity-summary?hours=24&employee_id=3
// Breaks down time spent per application (by count of 5-minute activity
// pings, which is a close proxy for minutes spent) — optionally scoped to
// one employee. Powers the "where does time go" chart on the dashboard.
const activitySummary = async (req, res) => {
  const hours = Math.min(Math.max(parseInt(req.query.hours, 10) || 24, 1), 24 * 30);
  const employeeId = req.query.employee_id ? parseInt(req.query.employee_id, 10) : null;

  if (req.query.employee_id && Number.isNaN(employeeId)) {
    throw new ApiError(400, 'employee_id must be a number');
  }

  const { rows } = await db.query(
    `SELECT active_app_name, COUNT(*)::int AS ping_count
       FROM activity_logs
      WHERE recorded_at >= now() - ($1 || ' hours')::interval
        AND ($2::bigint IS NULL OR employee_id = $2)
      GROUP BY active_app_name
      ORDER BY ping_count DESC
      LIMIT 10`,
    [hours, employeeId]
  );

  const totalPings = rows.reduce((sum, row) => sum + row.ping_count, 0);
  const breakdown = rows.map((row) => ({
    active_app_name: row.active_app_name,
    ping_count: row.ping_count,
    percent: totalPings > 0 ? Math.round((row.ping_count / totalPings) * 1000) / 10 : 0,
  }));

  res.json({ hours, employee_id: employeeId, breakdown });
};

// POST /api/admin/employees/:id/send-check
// Queues an on-demand "are you there?" request for one employee, delivered
// the next time their desktop client polls GET /api/client/pending-ping
// (see that handler for the polling interval). At most one undelivered
// request is kept per employee — repeated clicks return the existing one
// instead of piling up duplicates.
const sendCheck = async (req, res) => {
  const employeeId = parseInt(req.params.id, 10);
  if (Number.isNaN(employeeId)) {
    throw new ApiError(400, 'employee id must be a number');
  }

  const { rows: employeeRows } = await db.query('SELECT id FROM employees WHERE id = $1', [employeeId]);
  if (employeeRows.length === 0) {
    throw new ApiError(404, 'Employee not found');
  }

  const { rows: existing } = await db.query(
    `SELECT id, requested_at FROM manual_ping_requests
      WHERE employee_id = $1 AND delivered_at IS NULL
      ORDER BY requested_at ASC
      LIMIT 1`,
    [employeeId]
  );
  if (existing.length > 0) {
    return res.status(200).json({ request: existing[0], already_pending: true });
  }

  const { rows } = await db.query(
    `INSERT INTO manual_ping_requests (employee_id)
     VALUES ($1)
     RETURNING id, requested_at`,
    [employeeId]
  );

  res.status(201).json({ request: rows[0], already_pending: false });
};

module.exports = { listEmployees, generateToken, pingsHistory, screenshots, activitySummary, sendCheck };
