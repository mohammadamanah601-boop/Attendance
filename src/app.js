const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const config = require('./config');
const routes = require('./routes');
const errorHandler = require('./middleware/errorHandler');

const app = express();

// Railway (and most PaaS hosts) put the app behind a reverse proxy that
// sets X-Forwarded-For. Without this, express-rate-limit can't trust that
// header and throws ERR_ERL_UNEXPECTED_X_FORWARDED_FOR on every request.
app.set('trust proxy', 1);

app.use(helmet());
app.use(cors());
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Blunt brute-force/abuse on write-heavy endpoints (registration, pings).
app.use(
  '/api',
  rateLimit({ windowMs: 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false })
);

// Serves saved screenshots so the admin dashboard can render them directly
// from the screenshot_url returned by the API. helmet's default
// Cross-Origin-Resource-Policy (same-origin) would otherwise block the
// dashboard — which typically runs on a different origin/port — from
// loading these as <img> subresources, even though CORS separately allows
// it. Scoped to just this route rather than loosened globally.
app.use('/uploads', (req, res, next) => {
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
});
app.use('/uploads', express.static(config.uploadsRoot));

app.use('/api', routes);

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.use((req, res) => res.status(404).json({ error: 'Not found' }));
app.use(errorHandler);

module.exports = app;
