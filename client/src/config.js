// Central place for every tunable constant. Override the API URL and quit
// password via environment variables when packaging for different
// deployments instead of editing this file per-build.
module.exports = {
  API_BASE_URL: process.env.TRACKER_API_URL || 'https://attendance-production-3120.up.railway.app',

  // How often the foreground app name is reported.
  ACTIVITY_INTERVAL_MS: 5 * 60 * 1000,

  // The surprise attentiveness check fires at a random point inside this
  // window, then reschedules the same way once it resolves.
  PING_MIN_INTERVAL_MS: 20 * 60 * 1000, // 20 minutes
  PING_MAX_INTERVAL_MS: 60 * 60 * 1000, // 60 minutes

  // Random checks only fire inside this local-time window (24h clock).
  // A computed fire time outside the window is deferred to the next
  // occurrence of WORK_HOURS_START_HOUR rather than skipped outright.
  WORK_HOURS_START_HOUR: parseInt(process.env.TRACKER_WORK_HOURS_START, 10) || 10, // 10am
  WORK_HOURS_END_HOUR: parseInt(process.env.TRACKER_WORK_HOURS_END, 10) || 17, // 5pm

  // How often the client asks the backend "does the admin want a check
  // right now?" — see manualPingPoller.js. Manual checks are not subject
  // to the work-hours window: an admin sending one is a deliberate,
  // one-off action, not the background random nuisance.
  MANUAL_PING_POLL_INTERVAL_MS: 15 * 1000,

  CHALLENGE_DURATION_SECONDS: 90,

  // If set, quitting from the tray requires this password. If left unset,
  // a plain Yes/No confirmation dialog is used instead.
  QUIT_PASSWORD: process.env.TRACKER_QUIT_PASSWORD || null,
};
