// Persists connection settings in localStorage so the admin only enters
// them once per browser. No login system here — the backend authenticates
// admin requests with a single shared `x-admin-api-key` header (see the
// server's README), so this dashboard is a thin client around that key.
const Config = {
  get apiBaseUrl() {
    return localStorage.getItem('tracker_api_base_url') || 'http://localhost:4000';
  },
  set apiBaseUrl(value) {
    localStorage.setItem('tracker_api_base_url', value.replace(/\/+$/, ''));
  },
  get adminApiKey() {
    return localStorage.getItem('tracker_admin_api_key') || '';
  },
  set adminApiKey(value) {
    localStorage.setItem('tracker_admin_api_key', value);
  },
  get isConfigured() {
    return Boolean(this.apiBaseUrl && this.adminApiKey);
  },
};
