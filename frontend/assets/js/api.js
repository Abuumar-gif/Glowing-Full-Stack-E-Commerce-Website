'use strict';

/**
 * Small fetch wrapper for the Glowing API.
 * - Same origin (served by the Node server): uses /api
 * - Opened from another port (Live Server etc.): talks to localhost:5000
 * Override anytime with: window.API_BASE = 'https://your-domain.com/api'
 */
const API_BASE =
  window.API_BASE ||
  (location.port && location.port !== '5000' ? 'http://localhost:5000/api' : '/api');

async function api(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = localStorage.getItem('token');
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(API_BASE + path, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the server. Is the backend running?');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || 'Something went wrong');
    err.status = res.status;
    throw err;
  }
  return data;
}
