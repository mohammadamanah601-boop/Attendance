const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const config = require('../config');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('./asyncHandler');
const db = require('../../db/pool');

// Authenticates the desktop client using the session token issued by
// POST /api/client/register. Re-checks the device_mappings table on every
// request so an admin revoking a device (deleting its mapping row) takes
// effect immediately, even for tokens that haven't expired yet.
const requireClientAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw new ApiError(401, 'Missing or malformed Authorization header');
  }

  let payload;
  try {
    payload = jwt.verify(token, config.sessionTokenSecret);
  } catch (err) {
    throw new ApiError(401, 'Invalid or expired session token');
  }

  const { rows } = await db.query(
    `SELECT employee_id FROM device_mappings
      WHERE employee_id = $1 AND device_identifier = $2`,
    [payload.employeeId, payload.deviceIdentifier]
  );

  if (rows.length === 0) {
    throw new ApiError(401, 'Device is no longer registered');
  }

  req.employeeId = payload.employeeId;
  req.deviceIdentifier = payload.deviceIdentifier;
  next();
});

// Authenticates admin dashboard requests via a shared secret header.
// This is intentionally minimal — swap for real admin-user auth
// (JWT/OAuth session + role checks) before going to production.
const requireAdminAuth = (req, res, next) => {
  const provided = req.headers['x-admin-api-key'];
  const expected = config.adminApiKey;

  const isValid =
    typeof provided === 'string' &&
    provided.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(expected));

  if (!isValid) {
    return next(new ApiError(401, 'Invalid admin API key'));
  }
  next();
};

module.exports = { requireClientAuth, requireAdminAuth };
