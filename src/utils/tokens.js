const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const config = require('../config');

// Unredeemed registration tokens are handed to employees (e.g. via email)
// so they can pair the desktop client with their account.
const generateRegistrationToken = () => crypto.randomBytes(24).toString('hex');

// Session tokens authenticate the desktop client after registration.
// They are scoped to a single (employeeId, deviceIdentifier) pair so a
// stolen token is useless once the device mapping is revoked.
const signSessionToken = (employeeId, deviceIdentifier) =>
  jwt.sign({ employeeId, deviceIdentifier }, config.sessionTokenSecret, {
    expiresIn: config.sessionTokenTtl,
  });

module.exports = { generateRegistrationToken, signSessionToken };
