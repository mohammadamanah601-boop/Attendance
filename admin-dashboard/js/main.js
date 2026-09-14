// Wires every section together: initial load, periodic polling, and the
// "API unreachable" banner shared across all of them.
const App = {
  STATUS_POLL_MS: 20000,

  init() {
    Theme.init();
    Settings.init();
    StatusGrid.init();
    EmployeeManagement.init();
    ScreenshotsGallery.init();
    ActivityChart.init();

    Settings.onSave = () => this.loadEverything();

    document.getElementById('ping-refresh').addEventListener('click', () => {
      PingTracker.refresh().catch((err) => Settings.showError(err.message));
    });

    if (Config.isConfigured) this.loadEverything();

    setInterval(() => {
      if (!Config.isConfigured) return;
      this.refreshStatusGrid();
    }, this.STATUS_POLL_MS);
  },

  async loadEverything() {
    await Promise.all([
      this.refreshStatusGrid(),
      this.safely(() => PingTracker.refresh()),
      this.safely(() => ScreenshotsGallery.refresh()),
      this.safely(() => ActivityChart.refresh()),
    ]);
  },

  async refreshStatusGrid() {
    try {
      const employees = await StatusGrid.refresh();
      ActivityChart.populateEmployeeFilter(employees);
      Settings.hideError();
      Settings.setConnectionState('ok');
    } catch (err) {
      Settings.showError(err.message);
    }
  },

  async safely(fn) {
    try {
      await fn();
    } catch (err) {
      Settings.showError(err.message);
    }
  },
};

document.addEventListener('DOMContentLoaded', () => App.init());
