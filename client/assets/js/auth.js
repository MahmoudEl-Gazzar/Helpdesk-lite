import { api } from './api.js';

export async function requireMe({ redirectToLogin = true } = {}) {
  try {
    const data = await api('/api/auth/me');
    return data.user;
  } catch (err) {
    if (redirectToLogin) {
      window.location.href = '/login.html';
    }
    throw err;
  }
}

export async function logout() {
  await api('/api/auth/logout', { method: 'POST' });
  window.location.href = '/login.html';
}

