const { Tray, Menu, nativeImage, app, dialog } = require('electron');
const path = require('path');
const store = require('./store');
const state = require('./state');
const { openQuitWindow } = require('./windows/quitWindow');

// `onOpen` is called when the user picks "Open" from the tray menu — wire
// it up to whatever "status/dashboard" window your app shows, if any.
function createTray({ onOpen }) {
  const iconPath = path.join(__dirname, '..', 'assets', 'tray-icon.png');
  const icon = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });

  const tray = new Tray(icon);
  tray.setToolTip('Employee Activity Tracker');

  function requestQuit() {
    if (state.challengeActive) {
      dialog.showMessageBoxSync({
        type: 'warning',
        message: 'Please complete the active verification check before quitting.',
      });
      return;
    }

    openQuitWindow((confirmed) => {
      if (confirmed) app.quit();
    });
  }

  function rebuildMenu() {
    const employee = store.getEmployee();

    const menu = Menu.buildFromTemplate([
      {
        label: employee ? `Signed in as ${employee.name}` : 'Not registered',
        enabled: false,
      },
      { type: 'separator' },
      { label: 'Open', click: () => onOpen && onOpen() },
      { type: 'separator' },
      { label: 'Quit', click: requestQuit },
    ]);

    tray.setContextMenu(menu);
  }

  rebuildMenu();
  return tray;
}

module.exports = { createTray };
