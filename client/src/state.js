// Small shared mutable state so unrelated modules (tray, challenge window)
// can coordinate without wiring up extra IPC/event plumbing.
module.exports = {
  challengeActive: false,
};
