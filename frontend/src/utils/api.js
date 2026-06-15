// SOURCE:
// Implementation Plan Phase 7A.1
// Tasks Epic 7 Task 7.1.1
// API Contracts sections 3, 4, and 5

const API_BASE_URL = import.meta.env?.VITE_API_URL || 'http://localhost:5000/api';

function buildUrl(path) {
  return `${API_BASE_URL}${path}`;
}

function getStoredToken() {
  if (typeof localStorage === 'undefined') {
    return null;
  }

  return (
    localStorage.getItem('shetrust_auth_token') ||
    localStorage.getItem('shetrust_anon_token')
  );
}

function storeAnonToken(response) {
  if (typeof localStorage === 'undefined') {
    return;
  }

  const anonToken = response.headers.get('x-auth-token');
  if (anonToken) {
    localStorage.setItem('shetrust_anon_token', anonToken);
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(buildUrl(path), {
    ...options,
    headers
  });
  storeAnonToken(response);

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const error = new Error(data?.error || 'Request failed');
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export const api = {
  get: path => request(path),
  post: (path, body) =>
    request(path, {
      method: 'POST',
      body: JSON.stringify(body)
    })
};

export const getSZCI = locationId => api.get(`/szci/${locationId}`);

export const getCompositeScore = locationId =>
  api.get(`/locations/${locationId}/composite`);

export const getProfile = username => api.get(`/profile/${username}`);

export const submitRating = ratingData => api.post('/ratings', ratingData);

export default api;
