const fs = require('fs');
const axios = require('axios');
const FormData = require('form-data');
const config = require('./config');
const store = require('./store');

const client = axios.create({ baseURL: config.API_BASE_URL, timeout: 15000 });

function authHeader() {
  const sessionToken = store.getSessionToken();
  if (!sessionToken) {
    throw new Error('Cannot call this endpoint before the device is registered');
  }
  return { Authorization: `Bearer ${sessionToken}` };
}

// POST /api/client/register — exchanges a one-time registration token for
// a long-lived session token scoped to this device.
async function registerDevice(registrationToken, deviceIdentifier) {
  const { data } = await client.post('/api/client/register', {
    registration_token: registrationToken,
    device_identifier: deviceIdentifier,
  });
  return data; // { session_token, employee }
}

// POST /api/client/activity — reports the current foreground app name.
async function sendActivity(activeAppName) {
  await client.post(
    '/api/client/activity',
    { active_app_name: activeAppName },
    { headers: authHeader() }
  );
}

// POST /api/client/ping-response — reports the outcome of an attentiveness
// check, with an optional screenshot attached as multipart/form-data.
// `pingRequestId` is set when this challenge was opened by an admin's
// "Send Check" rather than the random timer — the backend uses it to tag
// the ping as manually triggered and link it back to that request.
async function submitPingResult({ status, responseTimeSeconds, screenshotPath, pingRequestId }) {
  const form = new FormData();
  form.append('status', status);
  form.append('response_time_seconds', String(responseTimeSeconds));
  if (pingRequestId) {
    form.append('ping_request_id', String(pingRequestId));
  }

  const hasScreenshot = screenshotPath && fs.existsSync(screenshotPath);
  if (hasScreenshot) {
    form.append('screenshot', fs.createReadStream(screenshotPath), {
      filename: 'screenshot.png',
      contentType: 'image/png',
    });
  }

  await client.post('/api/client/ping-response', form, {
    headers: { ...authHeader(), ...form.getHeaders() },
  });

  if (hasScreenshot) {
    fs.unlink(screenshotPath, () => {}); // best-effort cleanup of the temp file
  }
}

// POST /api/client/pending-ping/claim — asks whether an admin has queued
// a manual attentiveness check for this employee; atomically claims it if
// so, so a later poll doesn't hand out the same request twice.
async function claimPendingPing() {
  const { data } = await client.post(
    '/api/client/pending-ping/claim',
    {},
    { headers: authHeader() }
  );
  return data; // { pending: false } or { pending: true, request_id }
}

module.exports = { registerDevice, sendActivity, submitPingResult, claimPendingPing };
