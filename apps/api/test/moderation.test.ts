import type { Types } from 'mongoose';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Agreement } from '../src/models/Agreement.js';
import { ContactMessage } from '../src/models/ContactMessage.js';
import { Property } from '../src/models/Property.js';
import { shortName } from '../src/routes/reviews.js';
import { useTestDb } from './helpers/db.js';
import { createUser } from './helpers/auth.js';
import { createProperty } from './helpers/fixtures.js';
import { recordMail } from './helpers/mail.js';

useTestDb();
const app = createApp();
const api = '/api/v1';

async function setup() {
  const owner = await createUser('owner');
  const tenant = await createUser('tenant', { name: 'Priya Sharma' });
  const other = await createUser('tenant');
  const admin = await createUser('admin');
  const p = await createProperty(owner.user._id);
  return { owner, tenant, other, admin, p, id: String(p._id) };
}

const sign = (propertyId: string, ownerId: Types.ObjectId, tenantId: Types.ObjectId) =>
  Agreement.create({
    propertyId,
    ownerId,
    tenantId,
    sharing: 3,
    rent: 3000,
    deposit: 3000,
    startDate: new Date(),
    durationMonths: 11,
    status: 'signed',
  });

describe('reviews', () => {
  it('only tenants with a signed agreement can review, once, and the rating updates', async () => {
    const { owner, tenant, other, id } = await setup();
    const body = { rating: 4, text: 'Clean rooms and good food, the caretaker is helpful.' };
    expect(
      (await request(app).post(`${api}/properties/${id}/reviews`).set(tenant.auth).send(body))
        .status,
    ).toBe(403);
    expect(
      (await request(app).post(`${api}/properties/${id}/reviews`).set(owner.auth).send(body))
        .status,
    ).toBe(403);

    await sign(id, owner.user._id, tenant.user._id);
    const detail = await request(app).get(`${api}/properties/${id}`).set(tenant.auth);
    expect(detail.body.viewer.canReview).toBe(true);

    const created = await request(app)
      .post(`${api}/properties/${id}/reviews`)
      .set(tenant.auth)
      .send(body);
    expect(created.status).toBe(201);
    expect(created.body.tenant.name).toBe('Priya S.');
    expect(
      (await request(app).post(`${api}/properties/${id}/reviews`).set(tenant.auth).send(body))
        .status,
    ).toBe(409);
    expect(
      (await request(app).post(`${api}/properties/${id}/reviews`).set(other.auth).send(body))
        .status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post(`${api}/properties/${id}/reviews`)
          .set(tenant.auth)
          .send({ rating: 6, text: 'x' })
      ).status,
    ).toBe(422);

    const p = (await Property.findById(id).lean())!;
    expect(p.ratingAvg).toBe(4);
    expect(p.ratingCount).toBe(1);
    const list = await request(app).get(`${api}/properties/${id}/reviews`);
    expect(list.body).toMatchObject({ total: 1, items: [{ rating: 4 }] });
  });

  it('shortens names', () => {
    expect(shortName('Priya Sharma')).toBe('Priya S.');
    expect(shortName('Rahul')).toBe('Rahul');
    expect(shortName(' Ananya  Roy  Ghosh ')).toBe('Ananya G.');
  });
});

describe('admin', () => {
  it('is admin-only', async () => {
    const { tenant, owner } = await setup();
    for (const who of [tenant, owner])
      expect((await request(app).get(`${api}/admin/stats`).set(who.auth)).status).toBe(403);
    expect((await request(app).get(`${api}/admin/stats`)).status).toBe(401);
  });

  it('approves and rejects pending listings, emailing the owner', async () => {
    const mail = recordMail();
    const { owner, admin } = await setup();
    const pending = await createProperty(owner.user._id, {
      status: 'pending',
      title: 'Pending PG near the college gate',
    });
    const list = await request(app).get(`${api}/admin/properties`).set(admin.auth);
    expect(list.body.items.map((i: { id: string }) => i.id)).toEqual([String(pending._id)]);
    expect(list.body.items[0].owner.email).toBe(owner.user.email);

    const rej = await request(app)
      .patch(`${api}/properties/${pending._id}/status`)
      .set(admin.auth)
      .send({ action: 'reject', reason: 'Photos are blurry' });
    expect(rej.status).toBe(200);
    expect((await Property.findById(pending._id).lean())!.rejectionReason).toBe(
      'Photos are blurry',
    );

    const ok = await request(app)
      .patch(`${api}/properties/${pending._id}/status`)
      .set(admin.auth)
      .send({ action: 'approve' });
    expect(ok.body.status).toBe('live');
    await new Promise((r) => setTimeout(r, 50));
    expect(mail.sent.map((m) => m.subject)).toEqual([
      'Nestville: "Pending PG near the college gate" needs changes',
      'Nestville: "Pending PG near the college gate" is live',
    ]);
  });

  it('handles reports, hides reviews and marks contact messages', async () => {
    const { owner, tenant, other, admin, id } = await setup();
    expect(
      (
        await request(app)
          .post(`${api}/properties/${id}/reports`)
          .set(other.auth)
          .send({ reason: 'Fake photos, the place looks different' })
      ).status,
    ).toBe(201);
    expect(
      (
        await request(app)
          .post(`${api}/properties/${id}/reports`)
          .set(other.auth)
          .send({ reason: 'Again the same problem' })
      ).status,
    ).toBe(409);
    expect(
      (
        await request(app)
          .post(`${api}/properties/${id}/reports`)
          .set(owner.auth)
          .send({ reason: 'My own listing' })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post(`${api}/properties/${id}/reports`)
          .send({ reason: 'anonymous report' })
      ).status,
    ).toBe(401);

    const reported = await request(app)
      .get(`${api}/admin/properties?status=reported`)
      .set(admin.auth);
    expect(reported.body.items[0]).toMatchObject({ id, openReports: 1 });
    const reports = await request(app).get(`${api}/admin/reports`).set(admin.auth);
    expect(reports.body.items).toHaveLength(1);
    const resolved = await request(app)
      .patch(`${api}/admin/reports/${reports.body.items[0].id}`)
      .set(admin.auth)
      .send({ status: 'resolved' });
    expect(resolved.body.status).toBe('resolved');

    await sign(id, owner.user._id, tenant.user._id);
    const r = await request(app)
      .post(`${api}/properties/${id}/reviews`)
      .set(tenant.auth)
      .send({ rating: 1, text: 'Spam spam spam spam spam spam' });
    const hidden = await request(app)
      .patch(`${api}/admin/reviews/${r.body.id}`)
      .set(admin.auth)
      .send({ status: 'hidden' });
    expect(hidden.body.status).toBe('hidden');
    expect((await Property.findById(id).lean())!.ratingCount).toBe(0);
    expect((await request(app).get(`${api}/properties/${id}/reviews`)).body.total).toBe(0);
    const all = await request(app).get(`${api}/admin/reviews`).set(admin.auth);
    expect(all.body.items[0]).toMatchObject({
      status: 'hidden',
      tenant: { name: 'Priya Sharma' },
      property: { id },
    });

    await request(app)
      .post(`${api}/contact`)
      .send({ name: 'Visitor', email: 'v@example.com', message: 'Do you list places in Howrah?' });
    const msgs = await request(app).get(`${api}/admin/contact?handled=false`).set(admin.auth);
    expect(msgs.body.items).toHaveLength(1);
    await request(app)
      .patch(`${api}/admin/contact/${msgs.body.items[0].id}`)
      .set(admin.auth)
      .send({ handled: true });
    expect(await ContactMessage.countDocuments({ handled: false })).toBe(0);

    const stats = await request(app).get(`${api}/admin/stats`).set(admin.auth);
    expect(stats.body).toMatchObject({
      openReports: 0,
      newContactMessages: 0,
      hiddenReviews: 1,
      users: { tenant: 2, owner: 1, admin: 1 },
    });
    const users = await request(app).get(`${api}/admin/users?q=priya`).set(admin.auth);
    expect(users.body.items).toHaveLength(1);
    expect(users.body.items[0]).not.toHaveProperty('passwordHash');
  });
});
