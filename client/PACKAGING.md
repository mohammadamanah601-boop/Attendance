# Packaging & Deployment Guide

Verified end-to-end on this machine: `npx electron-builder --win` produced a
working 76 MB NSIS installer from the exact config committed in
`package.json`. Steps below apply that same config to both platforms.

## Why electron-builder over electron-packager

electron-builder handles NSIS/DMG installer generation, code signing,
notarization, and asar packaging natively. electron-packager only produces
the raw unpacked app folder — you'd have to wrap it with a separate
installer/signing toolchain yourself to get to the same place. For a
product that needs auto-start registration and (eventually) auto-update,
electron-builder is the less-work path.

## 1. One-time setup

```bash
cd client
npm install
```

`electron` and `electron-builder` are already devDependencies — they're
excluded from the packaged app automatically (electron-builder only bundles
`dependencies`, not `devDependencies`).

Add a real app icon before shipping to end users:
- `build/icon.ico` — Windows, multi-resolution (16–256px)
- `build/icon.icns` — macOS

Reference them in `package.json`'s `build.win.icon` / `build.mac.icon`. Until
you add these, electron-builder falls back to a generic Electron icon (fine
for internal testing, not for a real rollout).

## 2. Build for Windows

```bash
npm run dist:win
```

This can run on Windows, macOS, or Linux (electron-builder cross-compiles
NSIS installers). Output: `dist/Employee Activity Tracker Setup <version>.exe`.

Current config (`package.json` → `build.nsis`):
- `oneClick: false` + `allowToChangeInstallationDirectory: true` — shows the
  standard install wizard instead of silently installing, so employees see
  what's being installed (matters for disclosed-monitoring compliance).
- `perMachine: true` — installs for all users and requires an elevation
  prompt (UAC), which also means the auto-start entry it creates isn't tied
  to a single Windows user profile. Set to `false` for a self-service,
  no-admin-required install if that fits your rollout better — trade-off is
  weaker auto-start guarantees on shared/multi-user machines.

### Code signing (Windows)

Without this, Windows SmartScreen will warn "Unknown publisher" on every
install — expect IT/security friction and reduced install completion.

1. Get a code signing certificate (OV or EV) from a CA (DigiCert, Sectigo,
   etc.) or your org's internal PKI.
2. Set env vars before building:
   ```bash
   export CSC_LINK=/path/to/certificate.pfx
   export CSC_KEY_PASSWORD=your-cert-password
   ```
3. `npm run dist:win` — electron-builder signs automatically when these are
   present; no config changes needed.

## 3. Build for macOS

Must run on an actual Mac (Apple's tooling for signing/notarization isn't
available on Windows/Linux) — use a Mac in-house or a macOS CI runner
(GitHub Actions `macos-latest`, for example).

```bash
npm run dist:mac
```

Output: `dist/Employee Activity Tracker-<version>.dmg`.

### Code signing + notarization (macOS)

Required — Gatekeeper blocks unsigned/unnotarized apps outright on modern
macOS, this isn't optional the way Windows SmartScreen is.

1. Enroll in the [Apple Developer Program](https://developer.apple.com/programs/) ($99/yr), get a "Developer ID Application" certificate installed in your Mac's Keychain.
2. Set env vars:
   ```bash
   export CSC_LINK=/path/to/certificate.p12
   export CSC_KEY_PASSWORD=your-cert-password
   export APPLE_ID=you@company.com
   export APPLE_APP_SPECIFIC_PASSWORD=xxxx-xxxx-xxxx-xxxx  # appleid.apple.com → Security
   export APPLE_TEAM_ID=YOUR_TEAM_ID
   ```
3. Install the notarization plugin and wire it into the build:
   ```bash
   npm install --save-dev @electron/notarize
   ```
   ```js
   // build/notarize.js
   const { notarize } = require('@electron/notarize');

   exports.default = async function notarizeApp(context) {
     if (context.electronPlatformName !== 'darwin') return;
     await notarize({
       appBundleId: 'com.example.employeetracker',
       appPath: `${context.appOutDir}/${context.packager.appInfo.productFilename}.app`,
       appleId: process.env.APPLE_ID,
       appleIdPassword: process.env.APPLE_APP_SPECIFIC_PASSWORD,
       teamId: process.env.APPLE_TEAM_ID,
     });
   };
   ```
   ```json
   // package.json → "build"
   "afterSign": "build/notarize.js"
   ```
4. `npm run dist:mac` — signs, then notarizes (this step calls out to Apple
   and can take several minutes; don't Ctrl-C it early).

`hardenedRuntime: true` + `entitlements: build/entitlements.mac.plist` are
already set in `package.json` — required for notarization to succeed, and
already includes the entitlement `active-win` needs for AppleEvents access.

## 4. Keeping it lightweight

Electron's baseline size (bundled Chromium + Node) is ~150–200MB regardless
of your app code — that's the floor, not something `asar`/compression
changes. What the current config already does to stay lean within that
floor:

- `"asar": true` — bundles app source into a single archive (faster reads,
  marginal size win). Note: asar is trivially unpacked with `npx asar
  extract` — treat it as packaging hygiene, not a security boundary (see
  the anti-tampering notes for why nothing client-side can be).
- `"compression": "maximum"` — slower build, smaller installer.
- `files` excludes: markdown, source maps, test directories.
- `devDependencies` (electron, electron-builder) never ship — confirmed by
  inspecting the built `app.asar`: neither appears under `node_modules`.
  (One transitive inclusion worth knowing about: `active-win`'s native
  binding puller drags in `@mapbox/node-pre-gyp` and friends — only ~230KB,
  not worth chasing, but if you swap `active-win` for another package later,
  check what it pulls in the same way.)

If true minimal footprint matters more than "ship an Electron app fast,"
that's a framework choice (e.g., Tauri, which uses the OS's native webview
instead of bundling Chromium) — out of scope for a bolt-on optimization,
worth knowing about if size becomes a real complaint.

## 5. Auto-start on boot

Already implemented in `main.js`:

```js
app.setLoginItemSettings({ openAtLogin: true, openAsHidden: true });
```

This is cross-platform (Windows Registry `Run` key equivalent, macOS Login
Items) and **only takes effect in a packaged, installed app** — running via
`npm start`/`electron .` in dev mode does not register anything, because
Electron needs a stable installed path to register against.

Notes per platform:

- **Windows**: with `perMachine: true` in the NSIS config, the login item
  applies at the machine level. It's a standard Registry `Run` entry — an
  employee with admin rights can find and delete it via Task Manager's
  Startup tab or `regedit`. There's no client-side way to prevent that
  against a locally-privileged user (see anti-tampering notes). Mitigate
  by treating "no activity pings for N hours" as its own signal on the
  admin dashboard, which catches deliberate disabling even though you
  can't technically prevent it.
- **macOS**: shows up in System Settings → General → Login Items, visible
  to the user (Ventura+). This transparency is actually a plus for
  disclosed-monitoring compliance, but means it's equally discoverable and
  removable by the employee — same mitigation as above applies.

## Verification checklist before a real rollout

- [ ] Real `build/icon.ico` and `build/icon.icns` in place
- [ ] Code signing configured for both platforms (no "Unknown publisher" / Gatekeeper block)
- [ ] macOS build notarized (`xcrun stapler validate YourApp.app` should say "The staple and validate action worked!")
- [ ] Installed app auto-starts after a real reboot (not just login-item registration — actually reboot and check)
- [ ] `TRACKER_API_URL` points at your real production backend, not `localhost`
- [ ] Admin dashboard shows the device coming online within the expected polling window after a fresh install
