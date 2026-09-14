const path = require('path');
require('dotenv').config();

const required = ['DATABASE_URL', 'SESSION_TOKEN_SECRET', 'ADMIN_API_KEY'];
for (const key of required) {
  if (!process.env[key]) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
}

module.exports = {
  port: parseInt(process.env.PORT, 10) || 4000,
  databaseUrl: process.env.DATABASE_URL,
  sessionTokenSecret: process.env.SESSION_TOKEN_SECRET,
  sessionTokenTtl: process.env.SESSION_TOKEN_TTL || '90d',
  adminApiKey: process.env.ADMIN_API_KEY,
  uploadsRoot: process.env.UPLOADS_ROOT
    ? path.resolve(process.env.UPLOADS_ROOT)
    : path.join(__dirname, '..', '..', 'uploads'),
  activeThresholdMinutes: parseInt(process.env.ACTIVE_THRESHOLD_MINUTES, 10) || 5,
  idleThresholdMinutes: parseInt(process.env.IDLE_THRESHOLD_MINUTES, 10) || 15,
};
