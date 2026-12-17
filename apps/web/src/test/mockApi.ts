import { vi } from 'vitest';

type Handler = (url: URL, init: RequestInit) => { status?: number; body?: unknown } | undefined;

/**
 * Replaces fetch with a tiny router. /auth/refresh answers 204 (anonymous), /institutions an
 * empty list, and anything else unhandled 401.
 */
export function mockApi(...handlers: Handler[]) {
  const calls: { method: string; path: string; body: unknown }[] = [];
  const fn = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input), 'http://localhost');
    const method = (init.method ?? 'GET').toUpperCase();
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : init.body;
    calls.push({ method, path: url.pathname.replace('/api/v1', ''), body });
    for (const h of handlers) {
      const r = h(url, { ...init, method });
      if (r) return json(r.status ?? 200, r.body);
    }
    if (url.pathname.endsWith('/institutions')) return json(200, { items: [] });
    if (url.pathname.endsWith('/auth/refresh')) return json(204, null);
    return json(401, { error: { code: 'UNAUTHORIZED', message: 'Not signed in' } });
  });
  vi.stubGlobal('fetch', fn);
  return { fn, calls };
}

const json = (status: number, body: unknown) =>
  new Response(status === 204 ? null : JSON.stringify(body ?? {}), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

export const route =
  (
    method: string,
    path: string | RegExp,
    reply:
      | { status?: number; body?: unknown }
      | ((url: URL, init: RequestInit) => { status?: number; body?: unknown }),
  ): Handler =>
  (url, init) => {
    const p = url.pathname.replace('/api/v1', '');
    const match = typeof path === 'string' ? p === path : path.test(p);
    if (!match || init.method !== method) return undefined;
    return typeof reply === 'function' ? reply(url, init) : reply;
  };

export const sampleUser = (over: Record<string, unknown> = {}) => ({
  id: '64b000000000000000000001',
  name: 'Riya Sen',
  email: 'riya@example.com',
  phone: null,
  role: 'tenant',
  emailVerified: true,
  isDemo: false,
  tenantProfile: { occupation: 'student' },
  savedProperties: [],
  createdAt: new Date().toISOString(),
  ...over,
});
