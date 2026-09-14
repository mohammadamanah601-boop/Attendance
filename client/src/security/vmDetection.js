const si = require('systeminformation');

// These heuristics are individually spoofable — a determined developer can
// edit SMBIOS strings or spoof a MAC prefix in an afternoon. Treat this as
// a tripwire that raises the cost of cheating and gives the admin
// dashboard something to flag for human review, never as a hard gate.
// WSL2, Parallels-on-Mac, and Docker Desktop's Hyper-V backend all trip
// several of these and are extremely common for *legitimate* dev work —
// do not auto-block registration on this alone.
const VM_VENDOR_SIGNATURES = [
  /vmware/i, /virtualbox/i, /vbox/i, /qemu/i, /kvm/i, /xen/i, /hyper-v/i, /parallels/i, /innotek/i,
];

const VM_MAC_PREFIXES = [
  '00:05:69', '00:0c:29', '00:1c:14', '00:50:56', // VMware
  '08:00:27', // VirtualBox
  '00:15:5d', // Hyper-V
  '00:1c:42', // Parallels
  '52:54:00', // QEMU/KVM
];

function matchesVmSignature(value) {
  return typeof value === 'string' && VM_VENDOR_SIGNATURES.some((pattern) => pattern.test(value));
}

// Returns { isLikelyVM, signals } — `signals` lists *why*, so an admin can
// see the evidence instead of trusting an opaque boolean.
async function detectVirtualMachine() {
  const [system, bios, baseboard, graphics, disks, networkInterfaces] = await Promise.all([
    si.system(),
    si.bios(),
    si.baseboard(),
    si.graphics(),
    si.diskLayout(),
    si.networkInterfaces(),
  ]);

  const signals = [];
  const check = (label, value) => {
    if (matchesVmSignature(value)) signals.push(`${label}: ${value}`);
  };

  check('system.manufacturer', system.manufacturer);
  check('system.model', system.model);
  check('bios.vendor', bios.vendor);
  check('baseboard.manufacturer', baseboard.manufacturer);
  (graphics.controllers || []).forEach((controller) => check('graphics.model', controller.model));
  disks.forEach((disk) => check('disk.name', disk.name));

  const interfaces = Array.isArray(networkInterfaces) ? networkInterfaces : [networkInterfaces];
  interfaces.forEach((iface) => {
    const mac = iface?.mac?.toLowerCase();
    if (mac && VM_MAC_PREFIXES.some((prefix) => mac.startsWith(prefix))) {
      signals.push(`network.mac: ${iface.iface || 'unknown'} (${mac})`);
    }
  });

  return { isLikelyVM: signals.length > 0, signals };
}

module.exports = { detectVirtualMachine };
