const config = require('./config');
const store = require('./store');
const { sendActivity } = require('./api');

let intervalHandle = null;

async function tick() {
  if (!store.isRegistered()) return;

  try {
    // active-win is ESM-only, so it's loaded via dynamic import from this
    // CommonJS module rather than a top-level require().
    const { default: activeWindow } = await import('active-win');
    const result = await activeWindow();
    const appName = result?.owner?.name || result?.title || 'Unknown';
    await sendActivity(appName);
  } catch (err) {
    // Never let a reporting failure crash the agent — just log and retry
    // on the next tick.
    console.error('[activityTracker] failed to report activity:', err.message);
  }
}

function startActivityTracker() {
  tick(); // report immediately so the dashboard isn't stale right after login
  intervalHandle = setInterval(tick, config.ACTIVITY_INTERVAL_MS);
}

function stopActivityTracker() {
  if (intervalHandle) clearInterval(intervalHandle);
  intervalHandle = null;
}

module.exports = { startActivityTracker, stopActivityTracker };
