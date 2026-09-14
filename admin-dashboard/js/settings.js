// Controls the Settings modal and the "can't reach API" error banner.
// `Settings.onSave` is set by main.js to trigger a full data refresh once
// the admin plugs in a working URL/key.
const Settings = {
  onSave: null,

  init() {
    const modal = document.getElementById('settings-modal');
    const openModal = () => {
      document.getElementById('settings-api-url').value = Config.apiBaseUrl;
      document.getElementById('settings-api-key').value = Config.adminApiKey;
      modal.classList.remove('hidden');
    };
    const closeModal = () => modal.classList.add('hidden');

    document.getElementById('settings-btn').addEventListener('click', openModal);
    document.getElementById('error-banner-settings').addEventListener('click', openModal);
    document.getElementById('settings-cancel').addEventListener('click', closeModal);

    document.getElementById('settings-save').addEventListener('click', () => {
      const url = document.getElementById('settings-api-url').value.trim();
      const key = document.getElementById('settings-api-key').value.trim();

      if (!url || !key) {
        Toast.show('Both fields are required.');
        return;
      }

      Config.apiBaseUrl = url;
      Config.adminApiKey = key;
      closeModal();
      Toast.show('Settings saved.');
      this.hideError();
      if (this.onSave) this.onSave();
    });

    document.getElementById('footer-api-url').textContent = Config.apiBaseUrl;

    if (!Config.isConfigured) openModal();
  },

  showError(message) {
    document.getElementById('error-banner-text').textContent = message;
    document.getElementById('error-banner').classList.remove('hidden');
    this.setConnectionState('error');
  },

  hideError() {
    document.getElementById('error-banner').classList.add('hidden');
    document.getElementById('footer-api-url').textContent = Config.apiBaseUrl;
  },

  setConnectionState(state) {
    const dot = document.getElementById('connection-dot');
    const label = document.getElementById('connection-label');
    dot.className = 'h-1.5 w-1.5 rounded-full';

    if (state === 'ok') {
      dot.classList.add('bg-emerald-500');
      label.textContent = 'Connected';
    } else if (state === 'error') {
      dot.classList.add('bg-rose-500');
      label.textContent = 'Disconnected';
    } else {
      dot.classList.add('bg-slate-400');
      label.textContent = 'Connecting…';
    }
  },
};
