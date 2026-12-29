import axios from 'axios';
import type { AxiosError, InternalAxiosRequestConfig } from 'axios';

// Backend origin. Empty = same origin (Nginx proxy on the frontend server).
// On Vercel set VITE_API_URL=https://your-backend-domain at build time.
const rawBase = ((import.meta.env.VITE_API_URL as string | undefined) || '').trim();
export const API_BASE = rawBase.replace(/\/+$/, '');

const api = axios.create({ baseURL: `${API_BASE}/api` });

interface RetryConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

let refreshPromise: Promise<string> | null = null;

export async function refreshAccessToken(): Promise<string> {
  if (!refreshPromise) {
    const refresh = localStorage.getItem('refresh_token');
    if (!refresh) throw new Error('No refresh token');
    refreshPromise = axios
      .post(`${API_BASE}/api/auth/token/refresh/`, { refresh })
      .then((res) => {
        const access = res.data.access as string;
        localStorage.setItem('access_token', access);
        if (res.data.refresh) localStorage.setItem('refresh_token', res.data.refresh);
        return access;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  async (err: AxiosError) => {
    const config = err.config as RetryConfig | undefined;
    const status = err.response?.status;
    const url = config?.url || '';
    if (status === 401 && config && !config._retry && !url.includes('/auth/token/')) {
      config._retry = true;
      try {
        const token = await refreshAccessToken();
        config.headers.Authorization = `Bearer ${token}`;
        return api(config);
      } catch {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('user');
        if (!window.location.pathname.startsWith('/login')) {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(err);
  }
);

export function apiError(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const e = err as AxiosError<Record<string, unknown>>;
  const data = e?.response?.data;
  if (!data) {
    if (e?.message === 'Network Error') return 'Network error. Check your connection.';
    return (e as Error)?.message || fallback;
  }
  if (typeof data === 'string') return data;
  const detail = data.detail;
  if (typeof detail === 'string') return detail;
  const parts: string[] = [];
  for (const [key, value] of Object.entries(data)) {
    if (Array.isArray(value)) parts.push(`${key}: ${value.join(', ')}`);
    else if (typeof value === 'string') parts.push(key === 'non_field_errors' ? value : `${key}: ${value}`);
    else if (value && typeof value === 'object') parts.push(`${key}: ${JSON.stringify(value)}`);
  }
  return parts.join(' · ') || fallback;
}

export interface SSEEvent {
  type: string;
  content?: string;
  detail?: string;
  message_id?: number;
}

/** Stream Server-Sent Events from an authenticated POST endpoint. */
export async function streamSSE(
  path: string,
  body: unknown,
  onEvent: (event: SSEEvent) => void,
  signal?: AbortSignal
): Promise<void> {
  let response = await fetch(`${API_BASE}/api${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${localStorage.getItem('access_token') || ''}`,
    },
    body: JSON.stringify(body),
    signal,
  });
  if (response.status === 401) {
    try {
      const token = await refreshAccessToken();
      response = await fetch(`${API_BASE}/api${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
        signal,
      });
    } catch {
      throw new Error('Session expired. Please sign in again.');
    }
  }
  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const data = await response.json();
      detail = data.detail || detail;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Streaming is not supported by this browser.');
  const decoder = new TextDecoder();
  let buffer = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split('\n\n');
    buffer = chunks.pop() || '';
    for (const chunk of chunks) {
      const line = chunk
        .split('\n')
        .filter((l) => l.startsWith('data:'))
        .map((l) => l.slice(5).trim())
        .join('');
      if (!line) continue;
      try {
        onEvent(JSON.parse(line) as SSEEvent);
      } catch {
        // ignore malformed chunk
      }
    }
  }
}

export default api;
