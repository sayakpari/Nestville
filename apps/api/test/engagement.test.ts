import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Property } from '../src/models/Property.js';
import { Agreement } from '../src/models/Agreement.js';
import { canonicalAgreement, signatureHash } from '../src/services/agreementTerms.js';
import { canDo, sameName, statusAfterSign } from '../src/services/agreementFlow.js';
import { useTestDb } from './helpers/db.js';
import { createUser } from './helpers/auth.js';
import { createProperty } from './helpers/fixtures.js';
import { recordMail } from './helpers/mail.js';

useTestDb();
const app = createApp();
const api = '/api/v1';
const soon = () => new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);

async function setup() {
  const owner = await createUser('owner', { name: 'Ananya Ghosh', phone: '9000000001' });
  const tenant = await createUser('tenant', { name: 'Priya Sharma', phone: '9000000005' });
  const stranger = await createUser('tenant');
  const admin = await createUser('admin');
  const p = await createProperty(owner.user._id);
  return { owner, tenant, stranger, admin, p, id: String(p._id) };
}

describe('agreement state machine', () => {
  it('allows only the documented transitions', () => {
    expect(canDo('approve', 'requested', 'owner')).toBe(true);
    expect(canDo('approve', 'requested', 'tenant')).toBe(false);
    expect(canDo('approve', 'approved', 'owner')).toBe(false);
    expect(canDo('reject', 'requested', 'owner')).toBe(true);
    expect(canDo('sign', 'requested', 'tenant')).toBe(false);
    expect(canDo('sign', 'approved', 'tenant')).toBe(true);
    expect(canDo('sign', 'signed', 'owner')).toBe(false);
    expect(canDo('cancel', 'approved', 'tenant')).toBe(true);
    expect(canDo('cancel', 'signed', 'tenant')).toBe(false);
    expect(canDo('cancel', 'requested', null)).toBe(false);
    expect(statusAfterSign(true, false)).toBe('approved');
    expect(statusAfterSign(true, true)).toBe('signed');
    expect(sameName('  priya   SHARMA ', 'Priya Sharma')).toBe(true);
    expect(sameName('Priya', 'Priya Sharma')).toBe(false);
  });
});

describe('enquiries', () => {
  it('a tenant writes, the owner replies, and the owner phone is then shown', async () => {
    const mail = recordMail();
    const { owner, tenant, stranger, id } = await setup();

    const before = await request(app).get(`${api}/properties/${id}`).set(tenant.auth);
    expect(before.body.owner.phone).toBeNull();

    const created = await request(app)
      .post(`${api}/properties/${id}/enquiries`)
      .set(tenant.auth)
      .send({ text: 'Is a bed free from next month?' });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      status: 'open',
      property: { id },
      messages: [{ fromRole: 'tenant' }],
    });
    await new Promise((r) => setTimeout(r, 50));
    expect(mail.sent.some((m) => m.to === owner.user.email && /new message/.test(m.subject))).toBe(
      true,
    );

    // A second message from the tenant joins the same thread.
    const again = await request(app)
      .post(`${api}/properties/${id}/enquiries`)
      .set(tenant.auth)
      .send({ text: 'Also, is food included?' });
    expect(again.status).toBe(200);
    expect(again.body.id).toBe(created.body.id);
    expect(again.body.messages).toHaveLength(2);

    const inbox = await request(app).get(`${api}/enquiries`).set(owner.auth);
    expect(inbox.body.items).toHaveLength(1);

    const reply = await request(app)
      .post(`${api}/enquiries/${created.body.id}/messages`)
      .set(owner.auth)
      .send({ text: 'Yes, from the 1st.' });
    expect(reply.status).toBe(201);
    expect(reply.body.status).toBe('replied');
    expect(reply.body.messages.at(-1).fromRole).toBe('owner');

    expect(
      (await request(app).get(`${api}/enquiries/${created.body.id}`).set(stranger.auth)).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .post(`${api}/enquiries/${created.body.id}/messages`)
          .set(stranger.auth)
          .send({ text: 'hello there' })
      ).status,
    ).toBe(404);

    const after = await request(app).get(`${api}/properties/${id}`).set(tenant.auth);
    expect(after.body.owner.phone).toBe('9000000001');
    expect(after.body.viewer.hasEnquiry).toBe(true);

    const closed = await request(app)
      .patch(`${api}/enquiries/${created.body.id}`)
      .set(tenant.auth)
      .send({ status: 'closed' });
    expect(closed.body.status).toBe('closed');
  });

  it('owners cannot enquire and empty messages are rejected', async () => {
    const { owner, tenant, id } = await setup();
    expect(
      (
        await request(app)
          .post(`${api}/properties/${id}/enquiries`)
          .set(owner.auth)
          .send({ text: 'hello there' })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post(`${api}/properties/${id}/enquiries`)
          .set(tenant.auth)
          .send({ text: ' ' })
      ).status,
    ).toBe(422);
    expect(
      (await request(app).post(`${api}/properties/${id}/enquiries`).send({ text: 'hello there' }))
        .status,
    ).toBe(401);
  });
});

describe('agreements', () => {
  it('runs request → approve → both sign → PDF, revealing the address and taking a bed', async () => {
    const mail = recordMail();
    const { owner, tenant, stranger, admin, id } = await setup();

    const req1 = await request(app)
      .post(`${api}/properties/${id}/agreements`)
      .set(tenant.auth)
      .send({ sharing: 3, startDate: soon(), durationMonths: 11 });
    expect(req1.status).toBe(201);
    const a = req1.body;
    expect(a).toMatchObject({ status: 'requested', rent: 3000, deposit: 3000, sharing: 3 });
    expect(a.property.address).toBeUndefined();
    expect(a.owner.phone).toBeUndefined();
    expect(a.can).toMatchObject({ approve: false, sign: false, cancel: true, downloadPdf: false });
    expect(a.terms.join(' ')).toMatch(/Rs\. 3,000/);

    // Duplicate request is refused.
    expect(
      (
        await request(app)
          .post(`${api}/properties/${id}/agreements`)
          .set(tenant.auth)
          .send({ sharing: 3, startDate: soon(), durationMonths: 11 })
      ).status,
    ).toBe(409);
    // Address still hidden on the listing.
    expect(
      (await request(app).get(`${api}/properties/${id}`).set(tenant.auth)).body.addressVisible,
    ).toBe(false);
    // Can't sign or get a PDF before approval; tenant can't approve.
    expect(
      (
        await request(app)
          .post(`${api}/agreements/${a.id}/sign`)
          .set(tenant.auth)
          .send({ fullName: 'Priya Sharma', agree: true })
      ).status,
    ).toBe(409);
    expect((await request(app).get(`${api}/agreements/${a.id}/pdf`).set(tenant.auth)).status).toBe(
      409,
    );
    expect(
      (await request(app).patch(`${api}/agreements/${a.id}/approve`).set(tenant.auth).send({}))
        .status,
    ).toBe(403);
    expect((await request(app).get(`${api}/agreements/${a.id}`).set(stranger.auth)).status).toBe(
      404,
    );

    const owned = await request(app).get(`${api}/agreements`).set(owner.auth);
    expect(owned.body.items[0].can.approve).toBe(true);

    const approved = await request(app)
      .patch(`${api}/agreements/${a.id}/approve`)
      .set(owner.auth)
      .send({ extraTerms: ['Keep the kitchen clean.'], noticeDays: 15 });
    expect(approved.status).toBe(200);
    expect(approved.body).toMatchObject({
      status: 'approved',
      noticeDays: 15,
      owner: { phone: '9000000001' },
    });
    expect(approved.body.property.address).toMatch(/Secret Lane/);
    expect(approved.body.terms).toContain('Keep the kitchen clean.');
    expect((await request(app).get(`${api}/properties/${id}`).set(tenant.auth)).body).toMatchObject(
      { addressVisible: true, viewer: { agreementStatus: 'approved' } },
    );

    // Name must match the account.
    const wrong = await request(app)
      .post(`${api}/agreements/${a.id}/sign`)
      .set(tenant.auth)
      .send({ fullName: 'Someone Else', agree: true });
    expect(wrong.status).toBe(422);
    expect(wrong.body.error.fields[0].path).toBe('fullName');
    expect(
      (
        await request(app)
          .post(`${api}/agreements/${a.id}/sign`)
          .set(tenant.auth)
          .send({ fullName: 'Priya Sharma' })
      ).status,
    ).toBe(422);

    const t = await request(app)
      .post(`${api}/agreements/${a.id}/sign`)
      .set(tenant.auth)
      .send({ fullName: 'priya sharma', agree: true });
    expect(t.status).toBe(200);
    expect(t.body.status).toBe('approved');
    expect(t.body.can.sign).toBe(false);
    expect(
      (
        await request(app)
          .post(`${api}/agreements/${a.id}/sign`)
          .set(tenant.auth)
          .send({ fullName: 'Priya Sharma', agree: true })
      ).status,
    ).toBe(409);

    const o = await request(app)
      .post(`${api}/agreements/${a.id}/sign`)
      .set(owner.auth)
      .send({ fullName: 'Ananya Ghosh', agree: true });
    expect(o.status).toBe(200);
    expect(o.body.status).toBe('signed');
    expect(o.body.tenantSignature.name).toBe('Priya Sharma');

    // Hash verifies against the stored terms.
    const doc = (await Agreement.findById(a.id))!;
    expect(doc.tenantSignature!.hash).toBe(
      signatureHash(canonicalAgreement(doc), 'Priya Sharma', doc.tenantSignature!.at),
    );

    // A bed was taken.
    const p = (await Property.findById(id).lean())!;
    expect(p.occupancy.find((x) => x.sharing === 3)!.bedsAvailable).toBe(1);

    // Signed agreements can't be cancelled.
    expect(
      (await request(app).patch(`${api}/agreements/${a.id}/cancel`).set(tenant.auth)).status,
    ).toBe(409);

    for (const who of [tenant, owner, admin]) {
      const pdf = await request(app)
        .get(`${api}/agreements/${a.id}/pdf`)
        .set(who.auth)
        .buffer(true)
        .parse((res, cb) => {
          const chunks: Buffer[] = [];
          res.on('data', (c: Buffer) => chunks.push(c));
          res.on('end', () => cb(null, Buffer.concat(chunks)));
        });
      expect(pdf.status).toBe(200);
      expect(pdf.headers['content-type']).toBe('application/pdf');
      expect(pdf.headers['content-disposition']).toMatch(
        /attachment; filename="nestville-agreement-/,
      );
      expect((pdf.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
    }
    await new Promise((r) => setTimeout(r, 50));
    const subjects = mail.sent.map((m) => m.subject);
    expect(subjects.some((s) => /asked for a bed/.test(s))).toBe(true);
    expect(subjects.some((s) => /was approved/.test(s))).toBe(true);
    expect(subjects.filter((s) => /is signed/.test(s))).toHaveLength(2);
  });

  it('rejects, cancels and checks beds', async () => {
    const { owner, tenant, id } = await setup();
    // sharing 2 has one bed; set it to 0 to see the guard.
    await Property.updateOne(
      { _id: id, 'occupancy.sharing': 2 },
      { $set: { 'occupancy.$.bedsAvailable': 0 } },
    );
    expect(
      (
        await request(app)
          .post(`${api}/properties/${id}/agreements`)
          .set(tenant.auth)
          .send({ sharing: 2, startDate: soon(), durationMonths: 6 })
      ).status,
    ).toBe(409);
    expect(
      (
        await request(app)
          .post(`${api}/properties/${id}/agreements`)
          .set(tenant.auth)
          .send({ sharing: 4, startDate: soon(), durationMonths: 6 })
      ).status,
    ).toBe(422);
    expect(
      (
        await request(app)
          .post(`${api}/properties/${id}/agreements`)
          .set(tenant.auth)
          .send({ sharing: 3, startDate: '2020-01-01', durationMonths: 6 })
      ).status,
    ).toBe(422);

    const a = (
      await request(app)
        .post(`${api}/properties/${id}/agreements`)
        .set(tenant.auth)
        .send({ sharing: 3, startDate: soon(), durationMonths: 6 })
    ).body;
    const rejected = await request(app)
      .patch(`${api}/agreements/${a.id}/reject`)
      .set(owner.auth)
      .send({ reason: 'Room is being repaired.' });
    expect(rejected.body).toMatchObject({
      status: 'rejected',
      rejectionReason: 'Room is being repaired.',
    });

    const b = (
      await request(app)
        .post(`${api}/properties/${id}/agreements`)
        .set(tenant.auth)
        .send({ sharing: 3, startDate: soon(), durationMonths: 6 })
    ).body;
    const cancelled = await request(app).patch(`${api}/agreements/${b.id}/cancel`).set(tenant.auth);
    expect(cancelled.body).toMatchObject({ status: 'cancelled', cancelledBy: 'tenant' });
    expect(
      (await request(app).patch(`${api}/agreements/${b.id}/approve`).set(owner.auth).send({}))
        .status,
    ).toBe(409);
  });
});
