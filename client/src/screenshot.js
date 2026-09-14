const path = require('path');
const os = require('os');
const fs = require('fs');
const { desktopCapturer, screen } = require('electron');

const TMP_DIR = path.join(os.tmpdir(), 'employee-tracker-screenshots');

// Captures the primary display to a temp PNG and returns its path, using
// Electron's built-in desktopCapturer (main-process-safe since Electron 8+)
// rather than shelling out to an external binary — no compiler/PATH
// dependency to break across machines. The caller deletes the file once
// uploaded (api.js does this).
async function captureScreenshot() {
  fs.mkdirSync(TMP_DIR, { recursive: true });

  const primaryDisplay = screen.getPrimaryDisplay();
  const scaleFactor = primaryDisplay.scaleFactor || 1;

  // desktopCapturer defaults to a tiny thumbnail unless you ask for the
  // real resolution explicitly — request the actual (scaled) screen size.
  const sources = await desktopCapturer.getSources({
    types: ['screen'],
    thumbnailSize: {
      width: Math.round(primaryDisplay.size.width * scaleFactor),
      height: Math.round(primaryDisplay.size.height * scaleFactor),
    },
  });

  const primarySource =
    sources.find((source) => source.display_id === String(primaryDisplay.id)) || sources[0];

  if (!primarySource) {
    throw new Error('No screen source available to capture');
  }

  const filePath = path.join(TMP_DIR, `ping-${Date.now()}.png`);
  fs.writeFileSync(filePath, primarySource.thumbnail.toPNG());
  return filePath;
}

module.exports = { captureScreenshot };
