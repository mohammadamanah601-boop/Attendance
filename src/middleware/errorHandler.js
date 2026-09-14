const multer = require('multer');
const ApiError = require('../utils/ApiError');

// Centralized error handler — must be registered last in app.js.
module.exports = (err, req, res, next) => { // eslint-disable-line no-unused-vars
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: err.message });
  }

  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({ error: err.message, details: err.details });
  }

  // Postgres unique_violation surfaces here if a controller didn't handle it explicitly.
  if (err.code === '23505') {
    return res.status(409).json({ error: 'Resource already exists' });
  }

  console.error(err);
  return res.status(500).json({ error: 'Internal server error' });
};
