const { machineIdSync } = require('node-machine-id');
const os = require('os');

// A stable identifier for this physical machine: readable hostname plus a
// hashed hardware ID (so it survives reinstalls but isn't just the raw,
// swappable hostname). Sent to the backend as `device_identifier`.
function getDeviceIdentifier() {
  const hardwareHash = machineIdSync(true).slice(0, 16);
  return `${os.hostname()}-${hardwareHash}`;
}

module.exports = { getDeviceIdentifier };
