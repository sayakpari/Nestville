import bcrypt from 'bcrypt';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { DEMO_ACCOUNTS, DEMO_OWNER_MAX_LISTINGS, DEMO_PASSWORD } from '@nestville/shared';
import { createApp } from '../src/app.js';
import { Property } from '../src/models/Property.js';
import { User } from '../src/models/User.js';
import { useTestDb } from './helpers/db.js';
import { createUser } from './helpers/auth.js';
import { createProperty } from './helpers/fixtures.js';
import { recordMail } from './helpers/mail.js';

useTestDb();
const app = createApp();
const api = '/api/v1';

const demoUser = (role: 'tenant' | 'owner') =>
  createUser(role, {
    isDemo: true,
    email: role === 'owner' ? DEMO_ACCOUNTS.owner : DEMO_ACCOUNTS.student,
  });

describe('demo accounts', () => {
  it('can sign in on many browsers at once (more than the usual 5 sessions)', async () => {
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 4);
    await createUser('tenant', { isDemo: true, email: DEMO_ACCOUNTS.student, passwordHash });
    for (let i = 0; i < 7; i++) {
      const res = await request(app)
        .post(`${api}/auth/login`)
        .send({ email: DEMO_ACCOUNTS.student, password: DEMO_PASSWORD });
      expect(res.status).toBe(200);
      expect(res.body.user.isDemo).toBe(true);
    }
    const user = await User.findOne({ email: DEMO_ACCOUNTS.student }).select('+refreshTokens');
    expect(user!.refreshTokens).toHaveLength(7);
  });

  it("can't change name or phone, but can update the search profile", async () => {
    const demo = await demoUser('tenant');
    const rename = await request(app).patch(`${api}/me`).set(demo.auth).send({ name: 'Hacker' });
    expect(rename.status).toBe(403);
    expect(rename.body.error.code).toBe('DEMO_ACCOUNT');
    const phone = await request(app)
      .patch(`${api}/me`)
      .set(demo.auth)
      .send({ phone: '9876543210' });
    expect(phone.status).toBe(403);
    const profile = await request(app)
      .patch(`${api}/me`)
      .set(demo.auth)
      .send({ tenantProfile: { occupation: 'student', budgetMax: 8000 } });
    expect(profile.status).toBe(200);
    expect(profile.body.user.tenantProfile.budgetMax).toBe(8000);
    // Ordinary accounts are unaffected.
    const normal = await createUser('tenant');
    expect(
      (await request(app).patch(`${api}/me`).set(normal.auth).send({ name: 'New Name' })).status,
    ).toBe(200);
  });

  it('never sends a password reset email for a demo account', async () => {
    const mail = recordMail();
    const demo = await demoUser('tenant');
    const res = await request(app)
      .post(`${api}/auth/forgot-password`)
      .send({ email: demo.user.email });
    expect(res.status).toBe(200); // same answer as for anyone else
    expect(mail.sent).toHaveLength(0);
    const normal = await createUser('tenant');
    await request(app).post(`${api}/auth/forgot-password`).send({ email: normal.user.email });
    expect(mail.sent).toHaveLength(1);
  });

  it("publishes the demo owner's listings at once (labelled as samples); others wait for review", async () => {
    const demo = await demoUser('owner');
    const created = await request(app)
      .post(`${api}/properties`)
      .set(demo.auth)
      .send({ title: 'Recruiter test listing', type: 'pg' });
    expect(created.status).toBe(201);
    expect((await Property.findById(created.body.id))!.isSample).toBe(true);

    const draft = await createProperty(demo.user._id, { status: 'draft' });
    const submit = await request(app)
      .patch(`${api}/properties/${String(draft._id)}/status`)
      .set(demo.auth)
      .send({ action: 'submit' });
    expect(submit.status).toBe(200);
    expect(submit.body.status).toBe('live');

    const owner = await createUser('owner');
    const theirs = await createProperty(owner.user._id, { status: 'draft' });
    const pending = await request(app)
      .patch(`${api}/properties/${String(theirs._id)}/status`)
      .set(owner.auth)
      .send({ action: 'submit' });
    expect(pending.body.status).toBe('pending');
    expect((await Property.findById(theirs._id))!.isSample).toBe(false);
  });

  it(`caps the demo owner at ${DEMO_OWNER_MAX_LISTINGS} listings`, async () => {
    const demo = await demoUser('owner');
    for (let i = 0; i < DEMO_OWNER_MAX_LISTINGS; i++) {
      await createProperty(demo.user._id, { status: 'draft' });
    }
    const res = await request(app)
      .post(`${api}/properties`)
      .set(demo.auth)
      .send({ title: 'One too many', type: 'pg' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('DEMO_LIMIT');
  });
});
