const { BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const config = require('../config');

// Confirms the user really wants to quit before tearing down the tray app.
// If TRACKER_QUIT_PASSWORD is configured, a password prompt window is used;
// otherwise a plain native confirmation dialog is enough.
function openQuitWindow(callback) {
  if (!config.QUIT_PASSWORD) {
    const choice = dialog.showMessageBoxSync({
      type: 'question',
      buttons: ['Cancel', 'Quit'],
      defaultId: 0,
      cancelId: 0,
      message: 'Quit Employee Activity Tracker?',
    });
    callback(choice === 1);
    return;
  }

  let resolved = false;
  const win = new BrowserWindow({
    width: 360,
    height: 220,
    resizable: false,
    minimizable: false,
    maximizable: false,
    alwaysOnTop: true,
    webPreferences: {
      preload: path.join(__dirname, '..', '..', 'preload', 'quit.preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, '..', '..', 'renderer', 'quit', 'index.html'));

  ipcMain.handle('quit:submit', (event, password) => {
    if (event.sender !== win.webContents) return { correct: false };

    const correct = password === config.QUIT_PASSWORD;
    if (correct) {
      resolved = true;
      win.close();
      callback(true);
    }
    return { correct };
  });

  win.on('closed', () => {
    ipcMain.removeHandler('quit:submit');
    if (!resolved) callback(false);
  });
}

module.exports = { openQuitWindow };
