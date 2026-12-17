import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

describe('GET /api/v1/health', () => {
  const app = createApp();

  it('returns status JSON', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ db: 'disconnected', status: 'degraded' });
    expect(typeof res.body.uptimeSeconds).toBe('number');
  });

  it('sets security headers and hides x-powered-by', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('returns a JSON 404 for unknown routes', async () => {
    const res = await request(app).get('/api/v1/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

describe('API docs', () => {
  it('serves the OpenAPI spec and Swagger UI', async () => {
    const app = createApp();
    const spec = await request(app).get('/api/docs/openapi.json');
    expect(spec.status).toBe(200);
    expect(spec.body.openapi).toBe('3.0.3');
    expect(Object.keys(spec.body.paths)).toEqual(
      expect.arrayContaining(['/properties', '/agreements/{id}/sign', '/admin/stats']),
    );
    expect(spec.body.components.schemas.AgreementSign.required).toEqual(['fullName', 'agree']);
    const ui = await request(app).get('/api/docs/');
    expect(ui.status).toBe(200);
    expect(ui.text).toContain('swagger-ui');
  });
});

describe('proxy diagnostics', () => {
  it('shows the X-Forwarded-For chain only when asked (?proxy=1)', async () => {
    const app = createApp();
    const plain = await request(app).get('/api/v1/health').set('X-Forwarded-For', '203.0.113.7');
    expect(plain.body.forwardedFor).toBeUndefined();
    const res = await request(app)
      .get('/api/v1/health?proxy=1')
      .set('X-Forwarded-For', '203.0.113.7, 198.51.100.2');
    expect(res.body.forwardedFor).toEqual(['203.0.113.7', '198.51.100.2']);
    expect(res.body.trustProxy).toBe(1);
    // With one trusted hop, the API sees the right-most forwarded address.
    expect(res.body.clientIp).toBe('198.51.100.2');
  });
});
