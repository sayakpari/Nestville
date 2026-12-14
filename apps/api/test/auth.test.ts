import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { useTestDb } from './helpers/db.js';
import { recordMail } from './helpers/mail.js';
import { getCookie } from './helpers/auth.js';

useTestDb();
const app = createApp();
const mail = recordMail();
beforeEach(() => mail.clear());

const newUser = {
  name: 'Riya Sen',
  email: 'Riya@Example.com',
  password: 'secret123',
  role: 'tenant',
  tenantProfile: { occupation: 'student', gender: 'female', budgetMax: 6000 },
};

async function register(body: object = newUser) {
  return request(app).post('/api/v1/auth/register').send(body);
}

describe('POST /auth/register', () => {
  it('creates a user, returns an access token and sets the refresh cookie', async () => {
    const res = await register();
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({
      email: 'riya@example.com',
      role: 'tenant',
      emailVerified: false,
    });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.accessToken).toEqual(expect.any(String));
    const cookie = getCookie(res, 'nv_rt')!;
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Path=\/api\/v1\/auth/);
  });

  it('hashes the password with bcrypt cost 12', async () => {
    await register();
    const u = await User.findOne({ email: 'riya@example.com' }).select('+passwordHash');
    expect(u!.passwordHash).toMatch(/^\$2[aby]\$12\$/);
  });

  it('rejects duplicates and invalid input with field errors', async () => {
    await register();
    const dup = await register();
    expect(dup.status).toBe(409);
    const bad = await register({ ...newUser, email: 'nope', password: 'short' });
    expect(bad.status).toBe(422);
    expect(bad.body.error.fields.map((f: { path: string }) => f.path)).toEqual(
      expect.arrayContaining(['email', 'password']),
    );
  });

  it('does not let anyone sign up as admin', async () => {
    const res = await register({ ...newUser, role: 'admin' });
    expect(res.status).toBe(422);
  });

  it('sends a verification email that verifies the account', async () => {
    await register();
    expect(mail.last()!.subject).toMatch(/verify/i);
    const res = await request(app)
      .get('/api/v1/auth/verify-email')
      .query({ token: mail.lastToken() });
    expect(res.status).toBe(200);
    expect(res.body.user.emailVerified).toBe(true);
    const again = await request(app)
      .get('/api/v1/auth/verify-email')
      .query({ token: mail.lastToken() });
    expect(again.status).toBe(400);
  });
});

describe('POST /auth/login', () => {
  it('logs in with the right password only', async () => {
    await register();
    const ok = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'riya@example.com', password: 'secret123' });
    expect(ok.status).toBe(200);
    expect(ok.body.accessToken).toBeTruthy();
    const wrong = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'riya@example.com', password: 'wrong123' });
    expect(wrong.status).toBe(401);
    const unknown = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'x@example.com', password: 'wrong123' });
    expect(unknown.status).toBe(401);
    expect(unknown.body.error.message).toBe(wrong.body.error.message);
  });
});

describe('refresh token rotation', () => {
  it('rotates the refresh token on every use and rejects the old one', async () => {
    const reg = await register();
    const first = getCookie(reg, 'nv_rt')!.split(';')[0]!;

    const r1 = await request(app).post('/api/v1/auth/refresh').set('Cookie', first);
    expect(r1.status).toBe(200);
    expect(r1.body.accessToken).toBeTruthy();
    const second = getCookie(r1, 'nv_rt')!.split(';')[0]!;
    expect(second).not.toBe(first);

    // Reusing the rotated token fails and, as a theft signal, ends all sessions.
    const reuse = await request(app).post('/api/v1/auth/refresh').set('Cookie', first);
    expect(reuse.status).toBe(401);
    const afterReuse = await request(app).post('/api/v1/auth/refresh').set('Cookie', second);
    expect(afterReuse.status).toBe(401);
  });

  it('stores only hashes of refresh tokens', async () => {
    const reg = await register();
    const token = decodeURIComponent(getCookie(reg, 'nv_rt')!.split(';')[0]!.split('=')[1]!);
    const u = await User.findOne({ email: 'riya@example.com' }).select('+refreshTokens');
    expect(u!.refreshTokens).toHaveLength(1);
    expect(JSON.stringify(u!.refreshTokens)).not.toContain(token.split('.')[1]);
  });

  it('answers 204 (no session) without a cookie and 401 for a forged one', async () => {
    expect((await request(app).post('/api/v1/auth/refresh')).status).toBe(204);
    const forged = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', 'nv_rt=64b000000000000000000001.abc');
    expect(forged.status).toBe(401);
  });
});

describe('POST /auth/logout', () => {
  it('revokes the refresh token', async () => {
    const reg = await register();
    const cookie = getCookie(reg, 'nv_rt')!.split(';')[0]!;
    const out = await request(app).post('/api/v1/auth/logout').set('Cookie', cookie);
    expect(out.status).toBe(204);
    expect((await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie)).status).toBe(
      401,
    );
  });
});

describe('password reset', () => {
  it('emails a link that resets the password once and expires', async () => {
    await register();
    const unknown = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'nobody@example.com' });
    expect(unknown.status).toBe(200);
    expect(mail.sent.filter((m) => /reset/i.test(m.subject))).toHaveLength(0);

    await request(app).post('/api/v1/auth/forgot-password').send({ email: 'riya@example.com' });
    const token = mail.lastToken()!;
    const reset = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token, password: 'newpass456' });
    expect(reset.status).toBe(200);
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'riya@example.com', password: 'newpass456' });
    expect(login.status).toBe(200);
    const reuse = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token, password: 'another789' });
    expect(reuse.status).toBe(400);
  });

  it('rejects an expired reset token', async () => {
    await register();
    await request(app).post('/api/v1/auth/forgot-password').send({ email: 'riya@example.com' });
    await User.updateOne(
      { email: 'riya@example.com' },
      { resetExpires: new Date(Date.now() - 1000) },
    );
    const res = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: mail.lastToken(), password: 'newpass456' });
    expect(res.status).toBe(400);
  });
});

describe('/me', () => {
  it('requires a valid access token', async () => {
    expect((await request(app).get('/api/v1/me')).status).toBe(401);
    expect((await request(app).get('/api/v1/me').set('Authorization', 'Bearer junk')).status).toBe(
      401,
    );
  });

  it('returns and updates the profile', async () => {
    const { body } = await register();
    const auth = { Authorization: `Bearer ${body.accessToken}` };
    const me = await request(app).get('/api/v1/me').set(auth);
    expect(me.body.user.tenantProfile).toMatchObject({ occupation: 'student', budgetMax: 6000 });
    const upd = await request(app)
      .patch('/api/v1/me')
      .set(auth)
      .send({ name: 'Riya S', phone: '98300 12345' });
    expect(upd.status).toBe(200);
    expect(upd.body.user).toMatchObject({ name: 'Riya S', phone: '9830012345' });
    const role = await request(app).patch('/api/v1/me').set(auth).send({ role: 'admin' });
    expect(role.body.user.role).toBe('tenant');
  });
});
