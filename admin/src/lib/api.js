const BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001';

async function request(path, options = {}) {
  const response = await fetch(`${BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Request failed: ${response.status}`);
  }

  return response.json();
}

export const api = {
  listRoles: () => request('/api/roles'),
  listReports: () => request('/api/reports'),
  listActiveSessions: () => request('/api/sessions/active'),
  createRole: (payload) => request('/api/roles', { method: 'POST', body: JSON.stringify(payload) }),
  createCandidate: (payload) =>
    request('/api/candidates', { method: 'POST', body: JSON.stringify(payload) }),
};
