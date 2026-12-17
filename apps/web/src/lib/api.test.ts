import { describe, expect, it, vi } from 'vitest';
import { api, ApiError, onSlowRequests } from './api';

const html = (status: number) =>
  new Response('<h1>Bad gateway</h1>', { status, headers: { 'Content-Type': 'text/html' } });
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** fetch that answers each call with the next response (or throws, for a network error). */
function sequence(...answers: (Response | Error)[]) {
  const fn = vi.fn(async () => {
    const next = answers.shift();
    if (!next) throw new Error('unexpected extra fetch');
    if (next instanceof Error) throw next;
    return next;
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

const paths = (fn: ReturnType<typeof sequence>) =>
  fn.mock.calls.map((c) => new URL(String((c as unknown[])[0]), 'http://x').pathname);

describe('cold start (sleeping server)', () => {
  it('waits for /health and retries a GET instead of failing, showing the waking banner', async () => {
    const fn = sequence(html(504), json(200, { status: 'ok' }), json(200, { items: [1] }));
    const states: boolean[] = [];
    const off = onSlowRequests((slow) => states.push(slow));
    await expect(api('/properties')).resolves.toEqual({ items: [1] });
    off();
    expect(paths(fn)).toEqual(['/api/v1/properties', '/api/v1/health', '/api/v1/properties']);
    expect(states).toEqual([true, false]);
  });

  it('also recovers from a network error', async () => {
    const fn = sequence(new TypeError('Failed to fetch'), json(200, {}), json(200, { ok: true }));
    await expect(api('/institutions')).resolves.toEqual({ ok: true });
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('does not repeat a POST: it waits, then asks the user to try again', async () => {
    const fn = sequence(html(502), json(200, {}));
    const err = await api('/enquiries', { method: 'POST', body: { text: 'hi' } }).catch(
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe('WOKE');
    expect(paths(fn)).toEqual(['/api/v1/enquiries', '/api/v1/health']);
  });

  it('passes real API errors (JSON) straight through without waiting', async () => {
    const fn = sequence(json(503, { error: { code: 'DB_DOWN', message: 'Database unavailable' } }));
    await expect(api('/properties')).rejects.toMatchObject({ status: 503, code: 'DB_DOWN' });
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
