const db = require('../../db/pool');
const ApiError = require('../utils/ApiError');
const { signSessionToken } = require('../utils/tokens');

// POST /api/client/register
// Redeems a registration_token, pairs the device to the employee, and
// returns a long-lived session token for subsequent client calls.
const register = async (req, res) => {
  const { registration_token, device_identifier } = req.body;

  if (!registration_token || !device_identifier) {
    throw new ApiError(400, 'registration_token and device_identifier are required');
  }

  const { rows: employeeRows } = await db.query(
    `SELECT id, name, email FROM employees WHERE registration_token = $1`,
    [registration_token]
  );

  if (employeeRows.length === 0) {
    throw new ApiError(404, 'Invalid or already-used registration token');
  }
  const employee = employeeRows[0];

  // device_identifier has a UNIQUE constraint, so re-registering the same
  // device (reinstall) simply re-points the existing mapping row.
  await db.query(
    `INSERT INTO device_mappings (employee_id, device_identifier)
     VALUES ($1, $2)
     ON CONFLICT (device_identifier)
     DO UPDATE SET employee_id = EXCLUDED.employee_id, registered_at = now()`,
    [employee.id, device_identifier]
  );

  // Registration tokens are single-use; clear it once redeemed so it
  // can't be replayed on a second device.
  await db.query(
    `UPDATE employees SET registration_token = NULL, status = 'idle' WHERE id = $1`,
    [employee.id]
  );

  const sessionToken = signSessionToken(employee.id, device_identifier);

  res.status(201).json({
    session_token: sessionToken,
    employee: { id: employee.id, name: employee.name, email: employee.email },
  });
};

// POST /api/client/ping-response
// Records the result of an "are you there?" pop-up test — either the
// random kind or one delivered via a claimed manual request (optional
// `ping_request_id` field, see claimPendingPing below) — optionally with a
// screenshot attached (multipart field name: "screenshot").
const pingResponse = async (req, res) => {
  const { status } = req.body;
  const responseTimeSeconds = Number(req.body.response_time_seconds) || 0;
  const VALID_STATUSES = new Set(['success', 'missed', 'failed']);

  if (!VALID_STATUSES.has(status)) {
    throw new ApiError(400, "status must be one of 'success', 'missed', 'failed'");
  }
  if (status === 'success' && !req.file) {
    throw new ApiError(400, 'A screenshot file is required when status is "success"');
  }

  let pingRequestId = null;
  if (req.body.ping_request_id) {
    pingRequestId = parseInt(req.body.ping_request_id, 10);
    if (Number.isNaN(pingRequestId)) {
      throw new ApiError(400, 'ping_request_id must be a number');
    }
  }

  const respondedAt = status === 'missed' ? null : new Date();
  const triggeredAt = new Date(Date.now() - responseTimeSeconds * 1000);
  const screenshotUrl = req.file ? `/uploads/screenshots/${req.file.filename}` : null;

  const { rows } = await db.query(
    `INSERT INTO pings (employee_id, triggered_at, responded_at, response_status, screenshot_url, triggered_by)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, triggered_at, responded_at, response_status, screenshot_url, triggered_by`,
    [req.employeeId, triggeredAt, respondedAt, status, screenshotUrl, pingRequestId ? 'manual' : 'random']
  );

  if (pingRequestId) {
    // Best-effort link back to the request that prompted this response —
    // scoped to this employee so a forged id can't attach to someone
    // else's request. If it doesn't match anything real, the ping is
    // still recorded, just without the back-link.
    await db.query(
      `UPDATE manual_ping_requests
          SET ping_id = $1
        WHERE id = $2 AND employee_id = $3 AND ping_id IS NULL`,
      [rows[0].id, pingRequestId, req.employeeId]
    );
  }

  await db.query(`UPDATE employees SET status = 'active' WHERE id = $1`, [req.employeeId]);

  res.status(201).json({ ping: rows[0] });
};

// POST /api/client/pending-ping/claim
// Atomically claims this employee's oldest undelivered manual ping
// request, if any exists. Polled on an interval by the desktop client
// (see client/src/manualPingPoller.js) — a "pending: true" response means
// the client should open the same attentiveness-check window used for
// random pings, passing the returned request_id through to
// POST /api/client/ping-response so the admin can see it was answered.
const claimPendingPing = async (req, res) => {
  const { rows } = await db.query(
    `UPDATE manual_ping_requests
        SET delivered_at = now()
      WHERE id = (
         SELECT id FROM manual_ping_requests
          WHERE employee_id = $1 AND delivered_at IS NULL
          ORDER BY requested_at ASC
          LIMIT 1
      )
      RETURNING id`,
    [req.employeeId]
  );

  if (rows.length === 0) {
    return res.json({ pending: false });
  }

  res.json({ pending: true, request_id: rows[0].id });
};

// POST /api/client/activity
// Heartbeat sent by the desktop client every ~5 minutes with the name of
// the foreground application.
const logActivity = async (req, res) => {
  const { active_app_name } = req.body;

  if (!active_app_name || typeof active_app_name !== 'string') {
    throw new ApiError(400, 'active_app_name is required');
  }

  const { rows } = await db.query(
    `INSERT INTO activity_logs (employee_id, active_app_name)
     VALUES ($1, $2)
     RETURNING id, active_app_name, recorded_at`,
    [req.employeeId, active_app_name.slice(0, 255)]
  );

  await db.query(`UPDATE employees SET status = 'active' WHERE id = $1`, [req.employeeId]);

  res.status(201).json({ activity_log: rows[0] });
};

module.exports = { register, pingResponse, logActivity, claimPendingPing };
