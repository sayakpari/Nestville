import type { ApiErrorBody, AuthResponse } from '@nestville/shared';

/** Same-origin API base: Vite proxies /api in dev, vercel.json rewrites it in production. */
export const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api/v1';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly fields: { path: string; message: string }[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// ---- access token (memory only; the refresh token is an httpOnly cookie) ----------------
let accessToken: string | null = null;
export const getAccessToken = () => accessToken;
export const setAccessToken = (t: string | null) => {
  accessToken = t;
};

// ---- "waking up the server" signal ---------------------------------------------------
type Listener = (slow: boolean) => void;
const listeners = new Set<Listener>();
let pendingSlow = 0;
export const SLOW_REQUEST_MS = 4000;
export function onSlowRequests(fn: Listener) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
const emitSlow = () => listeners.forEach((l) => l(pendingSlow > 0));

// ---- waking a sleeping server --------------------------------------------------------
// The free Render plan sleeps after 15 idle minutes and takes up to a minute to start. While it
// starts, the Vercel proxy may answer 502/503/504 (or the connection fails). Instead of showing
// an error, wait for /health with the "waking up" banner on, then retry once.
const WAKE_TIMEOUT_MS = 90_000;
const WAKE_POLL_MS = 3_000;
let waking: Promise<boolean> | null = null;

/** A proxy error page rather than an answer from our API (which always sends JSON errors). */
const isColdStart = (res: Response) =>
  (res.status === 502 || res.status === 503 || res.status === 504) &&
  !(res.headers.get('content-type') ?? '').includes('application/json');

/** Polls /health until the API answers (true) or 90 s pass / the browser is offline (false). */
export function waitForServer(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return Promise.resolve(false);
  }
  waking ??= (async () => {
    pendingSlow += 1;
    emitSlow();
    try {
      const deadline = Date.now() + WAKE_TIMEOUT_MS;
      while (Date.now() < deadline) {
        try {
          const res = await fetch(`${API_BASE}/health`, { cache: 'no-store' });
          if (res.ok) return true;
        } catch {
          /* still starting, try again */
        }
        await new Promise((r) => setTimeout(r, WAKE_POLL_MS));
      }
      return false;
    } finally {
      pendingSlow -= 1;
      emitSlow();
      waking = null;
    }
  })();
  return waking;
}

const WOKE_MESSAGE = 'The server was waking up. Please try again.';

/**
 * rawFetch that survives a cold start. `retryable` requests (GETs, the session refresh) are sent
 * again once the server is up; others are not repeated, since the first try may have reached it.
 */
async function send(path: string, init: RequestInit, retryable: boolean): Promise<Response> {
  let res: Response;
  try {
    res = await rawFetch(path, init);
  } catch (err) {
    if (!(await waitForServer())) throw err;
    if (!retryable) throw new ApiError(503, 'WOKE', WOKE_MESSAGE);
    return rawFetch(path, init);
  }
  if (isColdStart(res) && (await waitForServer())) {
    if (!retryable) throw new ApiError(503, 'WOKE', WOKE_MESSAGE);
    return rawFetch(path, init);
  }
  return res;
}

// ---- session expiry hook (AuthProvider clears the user) --------------------------------
let onAuthLost: (() => void) | null = null;
export const setOnAuthLost = (fn: (() => void) | null) => {
  onAuthLost = fn;
};

// ---- refresh (single flight) ----------------------------------------------------------
let refreshing: Promise<AuthResponse | null> | null = null;
export function refreshSession(): Promise<AuthResponse | null> {
  refreshing ??= (async () => {
    try {
      const res = await send('/auth/refresh', { method: 'POST' }, true);
      if (!res.ok || res.status === 204) {
        setAccessToken(null);
        return null;
      }
      const data = (await res.json()) as AuthResponse;
      setAccessToken(data.accessToken);
      return data;
    } catch {
      return null;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

async function rawFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  let slow = false;
  const timer = setTimeout(() => {
    slow = true;
    pendingSlow += 1;
    emitSlow();
  }, SLOW_REQUEST_MS);
  try {
    return await fetch(`${API_BASE}${path}`, { ...init, headers, credentials: 'same-origin' });
  } finally {
    clearTimeout(timer);
    if (slow) {
      pendingSlow -= 1;
      emitSlow();
    }
  }
}

async function toError(res: Response): Promise<ApiError> {
  let body: Partial<ApiErrorBody> = {};
  try {
    body = (await res.json()) as ApiErrorBody;
  } catch {
    /* not JSON (e.g. proxy error page) */
  }
  const e = body.error;
  if (!e && (res.status === 502 || res.status === 503 || res.status === 504)) {
    return new ApiError(
      res.status,
      'UNAVAILABLE',
      'The server is starting up. Please try again in a moment.',
    );
  }
  return new ApiError(
    res.status,
    e?.code ?? 'ERROR',
    e?.message ?? 'Something went wrong',
    e?.fields,
  );
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
}

export async function api<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { body, query, ...init } = opts;
  let url = path;
  if (query) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(query))
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    const s = qs.toString();
    if (s) url += (url.includes('?') ? '&' : '?') + s;
  }
  const payload =
    body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined;
  const method = (init.method ?? 'GET').toUpperCase();
  let res: Response;
  try {
    res = await send(url, { ...init, body: payload }, method === 'GET' || method === 'HEAD');
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(
      0,
      'NETWORK',
      'Could not reach the server. Check your connection and try again.',
    );
  }
  // Access token expired: refresh once and retry (not for auth endpoints themselves).
  if (res.status === 401 && !path.startsWith('/auth/') && accessToken !== null) {
    const refreshed = await refreshSession();
    if (refreshed) {
      res = await rawFetch(url, { ...init, body: payload });
    } else {
      onAuthLost?.();
    }
  }
  if (!res.ok) throw await toError(res);
  if (res.status === 204) return undefined as T;
  const type = res.headers.get('content-type') ?? '';
  return (type.includes('application/json') ? await res.json() : await res.blob()) as T;
}

/** Downloads a file (e.g. an agreement PDF) through the authenticated client. */
export async function downloadFile(path: string, filename: string) {
  const blob = await api<Blob>(path);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
