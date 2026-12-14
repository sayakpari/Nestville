import request from 'supertest';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Agreement } from '../src/models/Agreement.js';
import { Enquiry } from '../src/models/Enquiry.js';
import { Property } from '../src/models/Property.js';
import { User } from '../src/models/User.js';
import { setStorage, getStorage } from '../src/lib/storage.js';
import { useTestDb } from './helpers/db.js';
import { createUser } from './helpers/auth.js';
import { MemoryStorage, NSEC, createInstitution, createProperty } from './helpers/fixtures.js';

useTestDb();
const app = createApp();
const api = '/api/v1';

const storage = new MemoryStorage();
const original = getStorage();
beforeAll(() => setStorage(storage));
afterAll(() => setStorage(original));

async function setup() {
  const owner = await createUser('owner', { phone: '9000000001' });
  const other = await createUser('owner');
  const tenant = await createUser('tenant');
  const admin = await createUser('admin');
  const p = await createProperty(owner.user._id);
  return { owner, other, tenant, admin, p, id: String(p._id) };
}

const exactCoords = (p: { location?: { coordinates?: number[] | null } | null }) => ({
  lng: p.location!.coordinates![0],
  lat: p.location!.coordinates![1],
});

describe('GET /properties/:id – address privacy', () => {
  it('shows only locality and city and an approximate pin to the public', async () => {
    const { id, p } = await setup();
    const res = await request(app).get(`${api}/properties/${id}`);
    expect(res.status).toBe(200);
    expect(res.body.address).toEqual({ locality: 'Panchpota', city: 'Kolkata' });
    expect(res.body.addressVisible).toBe(false);
    expect(res.body.location).not.toEqual(exactCoords(p));
    expect(JSON.stringify(res.body)).not.toMatch(/Secret Lane|12\/3|Behind the temple|700152/);
    expect(res.body.owner.phone).toBeNull();
    expect(res.body.brokerFree).toBe(true);
  });

  it('shows the full address to the owner and to admins', async () => {
    const { id, owner, admin, p } = await setup();
    for (const who of [owner, admin]) {
      const res = await request(app).get(`${api}/properties/${id}`).set(who.auth);
      expect(res.body.addressVisible).toBe(true);
      expect(res.body.address).toMatchObject({ street: 'Secret Lane', pin: '700152' });
      expect(res.body.location).toEqual(exactCoords(p));
    }
  });

  it('reveals the address to a tenant only after the owner approves an agreement', async () => {
    const { id, tenant, owner, p } = await setup();
    const a = await Agreement.create({
      propertyId: p._id,
      ownerId: owner.user._id,
      tenantId: tenant.user._id,
      sharing: 2,
      rent: 4000,
      deposit: 4000,
      startDate: new Date(),
      durationMonths: 6,
      status: 'requested',
    });
    const before = await request(app).get(`${api}/properties/${id}`).set(tenant.auth);
    expect(before.body.addressVisible).toBe(false);
    expect(before.body.viewer.agreementId).toBe(String(a._id));

    a.status = 'approved';
    await a.save();
    const after = await request(app).get(`${api}/properties/${id}`).set(tenant.auth);
    expect(after.body.addressVisible).toBe(true);
    expect(after.body.address.street).toBe('Secret Lane');
  });

  it("hides the owner's phone until the tenant has enquired", async () => {
    const { id, tenant, owner, p } = await setup();
    expect(
      (await request(app).get(`${api}/properties/${id}`).set(tenant.auth)).body.owner.phone,
    ).toBeNull();
    await Enquiry.create({
      propertyId: p._id,
      tenantId: tenant.user._id,
      ownerId: owner.user._id,
      messages: [{ from: tenant.user._id, text: 'Is a bed free?' }],
    });
    const res = await request(app).get(`${api}/properties/${id}`).set(tenant.auth);
    expect(res.body.owner.phone).toBe('9000000001');
    expect(res.body.viewer.hasEnquiry).toBe(true);
  });

  it('counts views from visitors but not from the owner', async () => {
    const { id, owner } = await setup();
    await request(app).get(`${api}/properties/${id}`);
    await request(app).get(`${api}/properties/${id}`);
    await request(app).get(`${api}/properties/${id}`).set(owner.auth);
    expect((await Property.findById(id))!.views).toBe(2);
  });

  it('hides non-live listings from everyone except the owner and admins', async () => {
    const { id, owner, other, tenant, admin } = await setup();
    await Property.updateOne({ _id: id }, { status: 'draft' });
    expect((await request(app).get(`${api}/properties/${id}`)).status).toBe(404);
    expect((await request(app).get(`${api}/properties/${id}`).set(tenant.auth)).status).toBe(404);
    expect((await request(app).get(`${api}/properties/${id}`).set(other.auth)).status).toBe(404);
    expect((await request(app).get(`${api}/properties/${id}`).set(owner.auth)).status).toBe(200);
    expect((await request(app).get(`${api}/properties/${id}`).set(admin.auth)).status).toBe(200);
  });

  it('measures distance from a chosen college', async () => {
    const { id } = await setup();
    const ju = await createInstitution({
      name: 'Jadavpur University',
      shortName: 'JU',
      lat: 22.4995,
      lng: 88.3716,
    });
    const res = await request(app)
      .get(`${api}/properties/${id}`)
      .query({ near: String(ju._id) });
    expect(res.body.distanceKm).toBeGreaterThan(4);
    expect(res.body.distanceKm).toBeLessThan(6);
    expect(res.body.commute).toMatchObject({
      mode: expect.any(String),
      minutes: expect.any(Number),
    });
  });

  it('returns 404 for unknown or malformed ids', async () => {
    expect((await request(app).get(`${api}/properties/000000000000000000000000`)).status).toBe(404);
    expect((await request(app).get(`${api}/properties/nope`)).status).toBe(404);
  });
});

describe('owner listing routes – permissions', () => {
  it('lets only owners create drafts', async () => {
    const { tenant, owner } = await setup();
    const body = { title: 'My new PG', type: 'pg', location: NSEC };
    expect((await request(app).post(`${api}/properties`).send(body)).status).toBe(401);
    expect((await request(app).post(`${api}/properties`).set(tenant.auth).send(body)).status).toBe(
      403,
    );
    const res = await request(app).post(`${api}/properties`).set(owner.auth).send(body);
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('draft');
    const doc = await Property.findById(res.body.id);
    expect(String(doc!.ownerId)).toBe(owner.id);
    expect(doc!.brokerFree).toBe(true);
  });

  it("never lets one owner edit, upload to, or delete another owner's listing", async () => {
    const { id, other, tenant } = await setup();
    for (const who of [other, tenant]) {
      expect(
        (
          await request(app)
            .patch(`${api}/properties/${id}`)
            .set(who.auth)
            .send({ title: 'Hacked title!' })
        ).status,
      ).toBe(403);
      expect((await request(app).delete(`${api}/properties/${id}`).set(who.auth)).status).toBe(403);
      expect(
        (
          await request(app)
            .patch(`${api}/properties/${id}/status`)
            .set(who.auth)
            .send({ action: 'pause' })
        ).status,
      ).toBe(403);
    }
    expect((await Property.findById(id))!.title).toBe('Sample girls PG near the college');
  });

  it('ignores attempts to set protected fields', async () => {
    const { id, owner, other } = await setup();
    const res = await request(app).patch(`${api}/properties/${id}`).set(owner.auth).send({
      title: 'Updated PG title here',
      ownerId: other.id,
      status: 'live',
      verified: true,
      ratingAvg: 5,
      brokerFree: false,
    });
    expect(res.status).toBe(200);
    const doc = await Property.findById(id);
    expect(doc!.title).toBe('Updated PG title here');
    expect(String(doc!.ownerId)).toBe(owner.id);
    expect(doc!.verified).toBe(false);
    expect(doc!.ratingAvg).toBe(0);
    expect(doc!.brokerFree).toBe(true);
  });

  it('strips $-operators from input', async () => {
    const { id, owner } = await setup();
    const res = await request(app)
      .patch(`${api}/properties/${id}`)
      .set(owner.auth)
      .send({
        title: { $gt: '' },
        description: 'Still a valid description that is long enough to keep.',
      });
    expect(res.status).toBe(422);
  });

  it('runs the status state machine (pause/resume by owner, approve/verify by admin)', async () => {
    const { id, owner, admin } = await setup();
    const status = (who: typeof owner, action: string) =>
      request(app).patch(`${api}/properties/${id}/status`).set(who.auth).send({ action });
    expect((await status(owner, 'pause')).body.status).toBe('paused');
    expect((await status(owner, 'pause')).status).toBe(409);
    expect((await status(owner, 'resume')).body.status).toBe('live');
    expect((await status(owner, 'approve')).status).toBe(403);
    expect((await status(admin, 'verify')).body.verified).toBe(true);
    expect((await status(admin, 'reject')).body.status).toBe('rejected');
    expect((await status(admin, 'approve')).body.status).toBe('live');
  });

  it('refuses to publish an incomplete draft and lists what is missing', async () => {
    const { owner } = await setup();
    const draft = await request(app)
      .post(`${api}/properties`)
      .set(owner.auth)
      .send({ title: 'Short' });
    const res = await request(app)
      .patch(`${api}/properties/${draft.body.id}/status`)
      .set(owner.auth)
      .send({ action: 'submit' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('NOT_READY');
    expect(res.body.error.fields.length).toBeGreaterThan(3);
  });

  it('publishes a complete draft (live when AUTO_APPROVE, else pending)', async () => {
    const { owner } = await setup();
    const p = await createProperty(owner.user._id, { status: 'draft' });
    const res = await request(app)
      .patch(`${api}/properties/${p._id}/status`)
      .set(owner.auth)
      .send({ action: 'submit' });
    expect(res.status).toBe(200);
    expect(['pending', 'live']).toContain(res.body.status);
  });

  it('deletes a listing and removes it from saved lists', async () => {
    const { id, owner, tenant } = await setup();
    await User.updateOne({ _id: tenant.user._id }, { $set: { savedProperties: [id] } });
    expect((await request(app).delete(`${api}/properties/${id}`).set(owner.auth)).status).toBe(204);
    expect(await Property.findById(id)).toBeNull();
    expect((await User.findById(tenant.user._id))!.savedProperties).toHaveLength(0);
  });
});

describe('media uploads', () => {
  const png = (w: number, h: number) =>
    sharp({ create: { width: w, height: h, channels: 3, background: '#a855f7' } })
      .png()
      .toBuffer();

  it('re-encodes photos to WebP with a random name, and lets the owner delete them', async () => {
    const { id, owner } = await setup();
    const res = await request(app)
      .post(`${api}/properties/${id}/media`)
      .set(owner.auth)
      .field('kind', 'photo')
      .attach('file', await png(800, 600), { filename: 'my-room.png', contentType: 'image/png' });
    expect(res.status).toBe(201);
    expect(res.body.key).toMatch(new RegExp(`^properties/${id}/`));
    expect(res.body.key).not.toContain('my-room');
    const stored = storage.files.get(res.body.key)!;
    expect((await sharp(stored).metadata()).format).toBe('webp');

    const del = await request(app)
      .delete(`${api}/properties/${id}/media/${encodeURIComponent(res.body.key)}`)
      .set(owner.auth);
    expect(del.status).toBe(200);
    expect(storage.removed).toContain(res.body.key);
  });

  it('accepts only 2:1 images as 360° panoramas', async () => {
    const { id, owner } = await setup();
    const bad = await request(app)
      .post(`${api}/properties/${id}/media`)
      .set(owner.auth)
      .field('kind', 'tour360')
      .attach('file', await png(800, 600), { filename: 'p.png', contentType: 'image/png' });
    expect(bad.status).toBe(422);
    const ok = await request(app)
      .post(`${api}/properties/${id}/media`)
      .set(owner.auth)
      .field('kind', 'tour360')
      .field('roomLabel', 'Bedroom')
      .attach('file', await png(1000, 500), { filename: 'p.png', contentType: 'image/png' });
    expect(ok.status).toBe(201);
    expect(ok.body.tour360[0].roomLabel).toBe('Bedroom');
  });

  it('rejects other file types, fake images and uploads by non-owners', async () => {
    const { id, owner, other } = await setup();
    const gif = await request(app)
      .post(`${api}/properties/${id}/media`)
      .set(owner.auth)
      .attach('file', Buffer.from('GIF89a'), { filename: 'a.gif', contentType: 'image/gif' });
    expect(gif.status).toBe(422);
    const fake = await request(app)
      .post(`${api}/properties/${id}/media`)
      .set(owner.auth)
      .attach('file', Buffer.from('<?php echo 1; ?>'), {
        filename: 'a.jpg',
        contentType: 'image/jpeg',
      });
    expect(fake.status).toBe(422);
    const notMine = await request(app)
      .post(`${api}/properties/${id}/media`)
      .set(other.auth)
      .attach('file', await png(400, 300), { filename: 'a.png', contentType: 'image/png' });
    expect(notMine.status).toBe(403);
  });

  it('caps a listing at 15 images', async () => {
    const { owner } = await setup();
    const photos = Array.from({ length: 15 }, (_, i) => ({ url: `/u/${i}`, key: `k${i}` }));
    const p = await createProperty(owner.user._id, { photos });
    const res = await request(app)
      .post(`${api}/properties/${p._id}/media`)
      .set(owner.auth)
      .attach('file', await png(400, 300), { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('TOO_MANY_FILES');
  });
});

describe('saved properties', () => {
  it('saves, lists and un-saves a live listing', async () => {
    const { id, tenant } = await setup();
    expect((await request(app).post(`${api}/me/saved/${id}`)).status).toBe(401);
    const save = await request(app).post(`${api}/me/saved/${id}`).set(tenant.auth);
    expect(save.body.savedProperties).toEqual([id]);
    await request(app).post(`${api}/me/saved/${id}`).set(tenant.auth); // idempotent
    const list = await request(app).get(`${api}/me/saved`).set(tenant.auth);
    expect(list.body.items.map((i: { id: string }) => i.id)).toEqual([id]);
    const detail = await request(app).get(`${api}/properties/${id}`).set(tenant.auth);
    expect(detail.body.viewer.saved).toBe(true);
    const unsave = await request(app).delete(`${api}/me/saved/${id}`).set(tenant.auth);
    expect(unsave.body.savedProperties).toEqual([]);
  });

  it('cannot save a draft', async () => {
    const { owner, tenant } = await setup();
    const p = await createProperty(owner.user._id, { status: 'draft' });
    expect((await request(app).post(`${api}/me/saved/${p._id}`).set(tenant.auth)).status).toBe(404);
  });
});

describe('POST /contact', () => {
  it('stores a valid message and rejects an invalid one', async () => {
    const ok = await request(app).post(`${api}/contact`).send({
      name: 'Asha',
      email: 'asha@example.com',
      message: 'Please add listings near IIEST.',
    });
    expect(ok.status).toBe(201);
    const bad = await request(app)
      .post(`${api}/contact`)
      .send({ name: '', email: 'nope', message: '' });
    expect(bad.status).toBe(422);
    expect(
      Object.keys(bad.body.error.fields ?? {}).length + (bad.body.error.fields?.length ?? 0),
    ).toBeGreaterThan(0);
  });
});
