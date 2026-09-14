const Store = require('electron-store');
const { safeStorage, app } = require('electron');
const fs = require('fs');
const path = require('path');

// Non-secret registration metadata still lives in electron-store.
const store = new Store({
  name: 'employee-tracker-config',
  schema: {
    employee: { type: 'object' },
    deviceIdentifier: { type: 'string' },
  },
});

// The session token is the one real secret this app holds, so it gets real
// OS-level protection — DPAPI on Windows, Keychain on macOS, libsecret on
// Linux — via Electron's built-in safeStorage, instead of electron-store's
// own encryption (which just XORs against a key sitting in plaintext in
// this repo's source and is trivially reversible by anyone who reads it).
// Note this only protects the token at rest on disk; it does nothing
// against a debugger attached to the running process, which is a
// fundamentally different (and much harder) problem — see the security
// notes in README.md.
function sessionTokenPath() {
  return path.join(app.getPath('userData'), 'session.bin');
}

function saveSessionToken(sessionToken) {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('OS-level credential encryption is unavailable on this machine.');
  }
  fs.writeFileSync(sessionTokenPath(), safeStorage.encryptString(sessionToken));
}

function readSessionToken() {
  const filePath = sessionTokenPath();
  if (!fs.existsSync(filePath)) return null;
  try {
    return safeStorage.decryptString(fs.readFileSync(filePath));
  } catch {
    // Corrupted, or encrypted on a different machine/OS-user — treat as
    // unregistered rather than crashing the agent.
    return null;
  }
}

module.exports = {
  isRegistered: () => Boolean(readSessionToken()),
  getSessionToken: () => readSessionToken(),
  getEmployee: () => store.get('employee'),

  saveRegistration({ sessionToken, employee, deviceIdentifier }) {
    saveSessionToken(sessionToken);
    store.set('employee', employee);
    store.set('deviceIdentifier', deviceIdentifier);
  },

  clearRegistration() {
    store.clear();
    const filePath = sessionTokenPath();
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  },
};
