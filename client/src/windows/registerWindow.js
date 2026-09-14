const { BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const store = require('../store');
const { registerDevice } = require('../api');
const { getDeviceIdentifier } = require('../deviceId');

// Shown on first run only. Collects the registration_token an admin handed
// to the employee and exchanges it for a session token via the backend.
function openRegisterWindow(onRegistered) {
  const win = new BrowserWindow({
    width: 420,
    height: 340,
    resizable: false,
    minimizable: false,
    maximizable: false,
    webPreferences: {
      preload: path.join(__dirname, '..', '..', 'preload', 'register.preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, '..', '..', 'renderer', 'register', 'index.html'));

  ipcMain.handle('register:submit', async (event, registrationToken) => {
    if (event.sender !== win.webContents) return { success: false };

    try {
      const deviceIdentifier = getDeviceIdentifier();
      const { session_token: sessionToken, employee } = await registerDevice(
        String(registrationToken).trim(),
        deviceIdentifier
      );

      store.saveRegistration({ sessionToken, employee, deviceIdentifier });
      win.close();
      onRegistered();
      return { success: true };
    } catch (err) {
      const message = err.response?.data?.error || 'Registration failed. Check the token and try again.';
      return { success: false, message };
    }
  });

  win.on('closed', () => {
    ipcMain.removeHandler('register:submit');
  });
}

module.exports = { openRegisterWindow };
