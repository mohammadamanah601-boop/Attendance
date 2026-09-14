# Employee Activity Tracker — Desktop Client

Electron tray agent for Windows & macOS. Registers the device once, then
silently reports foreground-app activity and responds to random
attentiveness checks against the [backend API](../README.md).

## Setup

```bash
cd client
npm install
TRACKER_API_URL=http://localhost:4000 npm start
```

Environment variables (set before `npm start`, or bake into the packaged build):

| Variable | Purpose | Default |
|---|---|---|
| `TRACKER_API_URL` | Backend base URL | `http://localhost:4000` |
| `TRACKER_QUIT_PASSWORD` | If set, quitting from the tray requires this password instead of a plain confirm dialog | unset |

## How it works

- **First run** — no session token in `electron-store` → opens the
  "Register Device" window (`src/windows/registerWindow.js`). Submits
  `{ registration_token, device_identifier }` to `POST /api/client/register`,
  stores the returned `session_token`.
- **Tray** (`src/tray.js`) — the only persistent UI. Shows who's signed in;
  "Quit" is gated by `requestQuit()` and refuses while a challenge is active.
- **Activity tracking** (`src/activityTracker.js`) — every 5 minutes, reads
  the foreground window via `active-win` and posts it to
  `POST /api/client/activity`.
- **Attentiveness checks** (`src/pingScheduler.js` +
  `src/windows/challengeWindow.js`) — fires at a random point between
  `PING_MIN_INTERVAL_MS`/`PING_MAX_INTERVAL_MS` (`src/config.js`). Opens a
  frameless, always-on-top, non-closable window with a random 4-digit code
  and a submit button placed at a random position. A 90-second timer in the
  **main process** (not the renderer) is what actually decides
  success/missed — the renderer's countdown is display-only, so a stalled
  or tampered renderer can't extend the deadline. Either outcome captures a
  screenshot (`src/screenshot.js`) and posts it to
  `POST /api/client/ping-response`.

## Windows/preload pairing

Each `BrowserWindow` gets its own `contextIsolation`-safe preload script
that exposes only the one IPC call that window needs — no broad Node
access leaks into any renderer:

| Window | Preload | Exposed API |
|---|---|---|
| Register | `preload/register.preload.js` | `window.registerApi.submit(token)` |
| Challenge | `preload/challenge.preload.js` | `window.challengeApi.onInit()`, `.submit(value)` |
| Quit confirm | `preload/quit.preload.js` | `window.quitApi.submit(password)` |

## Auto-start on login

Handled by Electron's built-in `app.setLoginItemSettings({ openAtLogin: true, openAsHidden: true })`
in `main.js` — no extra "auto-launch" package needed. This only takes
effect for a **packaged** app (`npm run dist`), not `npm start` in dev mode.

## Platform notes

- **macOS**: `active-win` needs *Screen Recording* permission (System
  Settings → Privacy & Security) to read window titles, and
  `screenshot-desktop` needs it too for screenshots. The user will be
  prompted on first use; the app must be re-approved after rebuilding
  during development.
- **Windows**: no special permissions needed for either package.
- Replace `assets/tray-icon.png` (currently a 1×1 placeholder) with a real
  16×16 / 32×32 icon before shipping.
- `closable: false` on the challenge window is best-effort — a user with
  Task Manager/Activity Monitor access can always kill the process. This
  is an inherent limit of any desktop monitoring agent, not something to
  try to patch around client-side.

## Packaging

```bash
npm run dist
```

Uses `electron-builder` (config lives in `package.json`) — produces an NSIS
installer on Windows and a `.dmg` on macOS.
