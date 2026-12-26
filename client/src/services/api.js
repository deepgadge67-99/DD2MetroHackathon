import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '/api/v1';

function safeStorageGet(key) {
  try {
    return typeof window !== 'undefined' && window.localStorage?.getItem ? window.localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeStorageSet(key, val) {
  try {
    if (typeof window === 'undefined' || !window.localStorage?.setItem) return;
    if (val) window.localStorage.setItem(key, val);
    else window.localStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

let accessTokenMemory = safeStorageGet('ddd_access_token');
let csrfTokenMemory = null;

export function setAccessToken(token) {
  accessTokenMemory = token;
  safeStorageSet('ddd_access_token', token);
}

export function getAccessToken() {
  return accessTokenMemory;
}

export function setCsrfToken(token) {
  csrfTokenMemory = token;
}

function readCookie(name) {
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[2]) : null;
}

export const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  if (accessTokenMemory) {
    config.headers.Authorization = `Bearer ${accessTokenMemory}`;
  }
  const csrf = csrfTokenMemory || readCookie('ddd_csrf_token');
  if (csrf && config.method && !['get', 'head', 'options'].includes(config.method.toLowerCase())) {
    config.headers['X-CSRF-Token'] = csrf;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const code = error.response?.data?.error?.code;

    // Auto-refresh expired access token once
    if (error.response?.status === 401 && code === 'AUTH_TOKEN_EXPIRED' && !original._retry) {
      original._retry = true;
      try {
        const res = await axios.post(`${API_BASE}/auth/refresh`, {}, { withCredentials: true });
        const { accessToken, csrfToken } = res.data.data;
        setAccessToken(accessToken);
        if (csrfToken) setCsrfToken(csrfToken);
        original.headers.Authorization = `Bearer ${accessToken}`;
        return api(original);
      } catch {
        setAccessToken(null);
      }
    }

    const message =
      error.response?.data?.error?.message ||
      error.message ||
      'Unable to reach server. Please check your connection.';
    const normalized = new Error(message);
    normalized.status = error.response?.status;
    normalized.code = code;
    normalized.details = error.response?.data?.error?.details;
    return Promise.reject(normalized);
  }
);
