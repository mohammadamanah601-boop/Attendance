// Thin wrapper around the admin API. Every call is authenticated with the
// shared `x-admin-api-key` header configured in Settings.
async function apiRequest(path, { method = 'GET', body } = {}) {
  if (!Config.isConfigured) {
    throw new Error('Set the backend URL and admin API key in Settings first.');
  }

  const response = await fetch(`${Config.apiBaseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'x-admin-api-key': Config.adminApiKey,
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.error || `Request failed with status ${response.status}`);
  }

  return response.json();
}

const Api = {
  getEmployees: () => apiRequest('/api/admin/employees'),

  generateToken: (name, email) =>
    apiRequest('/api/admin/generate-token', { method: 'POST', body: { name, email } }),

  getPingsHistory: () => apiRequest('/api/admin/pings-history'),

  getScreenshots: (page = 1, limit = 12) =>
    apiRequest(`/api/admin/screenshots?page=${page}&limit=${limit}`),

  getActivitySummary: (hours = 24, employeeId = null) =>
    apiRequest(
      `/api/admin/activity-summary?hours=${hours}${employeeId ? `&employee_id=${employeeId}` : ''}`
    ),

  // Queues an on-demand "are you there?" check — the employee's desktop
  // client picks it up on its next poll (up to ~15s later) and shows the
  // same attentiveness-check popup used for random pings.
  sendCheck: (employeeId) =>
    apiRequest(`/api/admin/employees/${employeeId}/send-check`, { method: 'POST' }),

  // Screenshot URLs come back as backend-relative paths (e.g.
  // "/uploads/screenshots/x.png"); resolve them against the configured
  // backend so <img> tags work regardless of where this dashboard is hosted.
  resolveAssetUrl: (relativePath) => `${Config.apiBaseUrl}${relativePath}`,
};
