const { BrowserWindow, ipcMain, screen } = require('electron');
const path = require('path');
const state = require('../state');
const config = require('../config');
const { submitPingResult } = require('../api');
const { captureScreenshot } = require('../screenshot');

const WINDOW_WIDTH = 420;
const WINDOW_HEIGHT = 320;
const BUTTON_WIDTH = 140;
const BUTTON_HEIGHT = 44;

function generateCode() {
  return String(Math.floor(1000 + Math.random() * 9000)); // 4-digit code, 1000-9999
}

// Picks a random spot for the submit button inside the window, clear of the
// code/input area above it, so a script clicking fixed screen coordinates
// can't reliably "solve" the challenge.
function randomButtonPosition() {
  const margin = 20;
  const safeTop = 200; // below the code + input UI
  const maxX = WINDOW_WIDTH - BUTTON_WIDTH - margin;
  const maxY = WINDOW_HEIGHT - BUTTON_HEIGHT - margin;

  return {
    x: margin + Math.floor(Math.random() * Math.max(maxX - margin, 1)),
    y: safeTop + Math.floor(Math.random() * Math.max(maxY - safeTop, 1)),
  };
}

// Opens the non-dismissible pop-up, waits for either a correct submission
// or a timeout, reports the outcome to the API, then invokes onResolved so
// the caller (the random scheduler, or the manual-ping poller) can move on.
// `options.pingRequestId` is set when this challenge was opened because an
// admin clicked "Send Check" rather than the random timer firing — it gets
// forwarded to the API so the resulting ping is linked back to that request.
function openChallengeWindow(onResolved, options = {}) {
  if (state.challengeActive) {
    // Lost a race with another trigger (random timer vs. manual poller
    // both firing close together). Whoever called us may have already
    // claimed a server-side request that must still be shown eventually,
    // so retry shortly instead of dropping it — this always resolves
    // within a few challenge cycles since state.challengeActive clears as
    // soon as the in-progress one finishes.
    setTimeout(() => openChallengeWindow(onResolved, options), 3000);
    return;
  }

  state.challengeActive = true;

  const { pingRequestId = null } = options;
  const code = generateCode();
  const triggeredAt = Date.now();
  let resolved = false;

  const { workAreaSize } = screen.getPrimaryDisplay();

  const win = new BrowserWindow({
    width: WINDOW_WIDTH,
    height: WINDOW_HEIGHT,
    x: Math.round((workAreaSize.width - WINDOW_WIDTH) / 2),
    y: Math.round((workAreaSize.height - WINDOW_HEIGHT) / 2),
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    closable: false, // best-effort: blocks the OS close affordance on Win/macOS
    fullscreenable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '..', '..', 'preload', 'challenge.preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      devTools: false,
    },
  });

  // 'screen-saver' level + visible-on-all-workspaces keeps the check on top
  // even over a fullscreen app/game/video.
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  win.once('ready-to-show', () => win.show());

  // Defense in depth: even if the OS lets a close attempt through, refuse
  // it until the challenge has actually been resolved by finish().
  win.on('close', (event) => {
    if (!resolved) event.preventDefault();
  });

  win.loadFile(path.join(__dirname, '..', '..', 'renderer', 'challenge', 'index.html'));

  win.webContents.once('did-finish-load', () => {
    win.webContents.send('challenge:init', {
      code,
      durationSeconds: config.CHALLENGE_DURATION_SECONDS,
      buttonPosition: randomButtonPosition(),
    });
  });

  ipcMain.handle('challenge:submit', (event, typedValue) => {
    if (event.sender !== win.webContents) return { correct: false };
    const correct = String(typedValue).trim() === code;
    if (correct) finish('success');
    return { correct };
  });

  // Authoritative timeout, independent of the renderer's own countdown
  // display — this is what actually enforces the 90-second limit, so a
  // frozen/tampered renderer can't buy extra time.
  const failSafeTimer = setTimeout(() => {
    finish('missed');
  }, config.CHALLENGE_DURATION_SECONDS * 1000);

  async function finish(status) {
    if (resolved) return;
    resolved = true;

    clearTimeout(failSafeTimer);
    ipcMain.removeHandler('challenge:submit');

    const responseTimeSeconds = Math.round((Date.now() - triggeredAt) / 1000);

    try {
      const screenshotPath = await captureScreenshot();
      await submitPingResult({ status, responseTimeSeconds, screenshotPath, pingRequestId });
    } catch (err) {
      console.error('[challengeWindow] failed to submit ping result:', err.message);
    }

    state.challengeActive = false;
    win.destroy();
    onResolved();
  }
}

module.exports = { openChallengeWindow };
