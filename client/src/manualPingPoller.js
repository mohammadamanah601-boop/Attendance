const config = require('./config');
const state = require('./state');
const store = require('./store');
const { claimPendingPing } = require('./api');
const { openChallengeWindow } = require('./windows/challengeWindow');

let intervalHandle = null;

// Asks the backend "does the admin want a check right now?" (see
// POST /api/client/pending-ping/claim). Runs alongside the random
// pingScheduler — both funnel through the same challenge window and the
// same state.challengeActive guard, so an admin-triggered check never
// overlaps a random one.
async function poll() {
  if (!store.isRegistered()) return;
  if (state.challengeActive) return; // a challenge is already showing; the request just waits server-side until the next tick

  try {
    const { pending, request_id: requestId } = await claimPendingPing();
    if (pending) {
      openChallengeWindow(() => {}, { pingRequestId: requestId });
    }
  } catch (err) {
    console.error('[manualPingPoller] failed to poll for a pending check:', err.message);
  }
}

function startManualPingPoller() {
  poll();
  intervalHandle = setInterval(poll, config.MANUAL_PING_POLL_INTERVAL_MS);
}

function stopManualPingPoller() {
  if (intervalHandle) clearInterval(intervalHandle);
  intervalHandle = null;
}

module.exports = { startManualPingPoller, stopManualPingPoller };
