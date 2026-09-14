const config = require('./config');
const state = require('./state');
const { openChallengeWindow } = require('./windows/challengeWindow');

let timeoutHandle = null;

function randomBetween(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function isWithinWorkHours(date) {
  const hour = date.getHours();
  return hour >= config.WORK_HOURS_START_HOUR && hour < config.WORK_HOURS_END_HOUR;
}

// The next local-time moment the work-hours window opens, at or after
// `fromDate` — today if it hasn't started yet, otherwise tomorrow.
function nextWorkHoursStart(fromDate) {
  const start = new Date(fromDate);
  start.setSeconds(0, 0);
  start.setMinutes(0);

  if (fromDate.getHours() < config.WORK_HOURS_START_HOUR) {
    start.setHours(config.WORK_HOURS_START_HOUR);
  } else {
    start.setDate(start.getDate() + 1);
    start.setHours(config.WORK_HOURS_START_HOUR);
  }
  return start;
}

// Picks a random point PING_MIN..PING_MAX_INTERVAL_MS from now, same as
// before, but if that point falls outside the work-hours window it's
// deferred to the next window's start instead of firing off-hours.
function scheduleNext() {
  const now = new Date();
  const randomDelay = randomBetween(config.PING_MIN_INTERVAL_MS, config.PING_MAX_INTERVAL_MS);
  let fireAt = new Date(now.getTime() + randomDelay);

  if (!isWithinWorkHours(fireAt)) {
    fireAt = nextWorkHoursStart(fireAt);
  }

  timeoutHandle = setTimeout(triggerChallenge, Math.max(fireAt.getTime() - now.getTime(), 0));
}

function triggerChallenge() {
  // Re-check at fire time, not just when scheduled — covers the case
  // where the timer was set hours ago and the window has since closed.
  if (!isWithinWorkHours(new Date())) {
    scheduleNext();
    return;
  }

  if (state.challengeActive) {
    // Another challenge (e.g. an admin-triggered manual one) is already
    // showing — try again next cycle instead of dropping this tick
    // silently, which would otherwise stop the scheduler for good.
    scheduleNext();
    return;
  }

  openChallengeWindow(() => scheduleNext());
}

function startPingScheduler() {
  scheduleNext();
}

function stopPingScheduler() {
  if (timeoutHandle) clearTimeout(timeoutHandle);
  timeoutHandle = null;
}

module.exports = { startPingScheduler, stopPingScheduler };
