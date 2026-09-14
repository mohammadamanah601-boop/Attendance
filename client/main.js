const { app } = require('electron');
const store = require('./src/store');
const { createTray } = require('./src/tray');
const { openRegisterWindow } = require('./src/windows/registerWindow');
const { startActivityTracker } = require('./src/activityTracker');
const { startPingScheduler } = require('./src/pingScheduler');
const { startManualPingPoller } = require('./src/manualPingPoller');

// Tray apps should only ever run one instance. If a second launch happens
// (e.g. the installer's post-install hook), just exit — the running
// instance already owns the tray icon and background timers.
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    // No-op: nothing to focus, this is a background agent, not a document app.
  });

  app.whenReady().then(bootstrap);
}

function bootstrap() {
  // No dock icon on macOS — the tray icon is the only visible surface.
  if (process.platform === 'darwin') app.dock.hide();

  // Launch automatically on login, minimized to tray (no window is opened).
  app.setLoginItemSettings({ openAtLogin: true, openAsHidden: true });

  createTray({ onOpen: () => {} });

  if (store.isRegistered()) {
    startBackgroundServices();
  } else {
    openRegisterWindow(startBackgroundServices);
  }

  // This is a tray-resident agent: closing a window (e.g. the register
  // screen) should never quit the whole app.
  app.on('window-all-closed', () => {});
}

function startBackgroundServices() {
  startActivityTracker();
  startPingScheduler();
  startManualPingPoller();
}

process.on('uncaughtException', (err) => {
  console.error('[main] uncaught exception:', err);
});
