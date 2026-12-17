// The UI calls the API on its own origin (/api/...). Nginx in the container (or the Ingress) forwards
// those calls to the backend, so the same image works in every environment with no rebuild.
// VITE_API_URL is only needed if the API ever lives on a different domain.
const BASE = import.meta.env.VITE_API_URL || '';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(body.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.fields = body.errors || null;
    throw err;
  }
  return body;
}

export const submitFeedback = (data) => request('/api/feedback', { method: 'POST', body: JSON.stringify(data) });
export const getFeedback = () => request('/api/feedback');
export const getStats = () => request('/api/feedback/stats');
