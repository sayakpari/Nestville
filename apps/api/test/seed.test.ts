import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { seedDatabase } from '../src/seed/index.js';
import { Agreement, Enquiry, Institution, Property, Review, User } from '../src/models/index.js';
import { getStorage, setStorage } from '../src/lib/storage.js';
import { useTestDb } from './helpers/db.js';
import { MemoryStorage } from './helpers/fixtures.js';

useTestDb({ clearAfterEach: false });
const app = createApp();
const original = getStorage();
beforeAll(async () => {
  setStorage(new MemoryStorage());
  await seedDatabase();
  await seedDatabase(); // re-running must not duplicate anything
}, 120_000);
afterAll(() => setStorage(original));

describe('seed', () => {
  it('is safe to re-run', async () => {
    expect(await Institution.countDocuments()).toBe(10);
    expect(await Property.countDocuments({ isSample: true })).toBe(30);
    expect(await User.countDocuments({ email: /^(admin|owner\d|tenant\d)@nestville\.dev$/ })).toBe(
      6,
    );
  });

  it('has 25+ live listings of every type and gender with rents from 2,500 to 18,000', async () => {
    const live = await Property.find({ status: 'live' }).lean();
    expect(live.length).toBeGreaterThanOrEqual(25);
    expect(new Set(live.map((p) => p.type))).toEqual(new Set(['mess', 'pg', 'flat', 'other']));
    expect(new Set(live.map((p) => p.gender))).toEqual(new Set(['male', 'female', 'any']));
    const rents = live.flatMap((p) => p.occupancy.map((o) => o.rent));
    expect(Math.min(...rents)).toBeGreaterThanOrEqual(2500);
    expect(Math.max(...rents)).toBeLessThanOrEqual(18000);
    expect(live.every((p) => p.photos.length >= 3 && p.isSample)).toBe(true);
    expect(live.some((p) => p.tour360.length === 2)).toBe(true);
  });

  it('includes a veg girls PG with a female caretaker within 3 km of NSEC under Rs 6,000 all-in', async () => {
    const nsec = await Institution.findOne({ shortName: 'NSEC' });
    const res = await request(app)
      .get('/api/v1/properties')
      .query({
        near: String(nsec!._id),
        maxDistanceKm: 3,
        gender: 'female',
        type: 'pg',
        food: 'veg',
        security: 'femaleCaretaker',
        budgetMax: 5999,
      });
    expect(res.body.total).toBeGreaterThanOrEqual(1);
    expect(res.body.items[0].gender).toBe('female');
  });

  it('has enquiries, agreements in every state, and reviews only from signed tenants', async () => {
    expect(await Enquiry.countDocuments()).toBeGreaterThanOrEqual(4);
    const states = await Agreement.distinct('status');
    expect(new Set(states)).toEqual(
      new Set(['requested', 'approved', 'rejected', 'signed', 'cancelled']),
    );
    const signed = await Agreement.find({ status: 'signed' }).lean();
    expect(signed.every((a) => a.tenantSignature?.hash && a.ownerSignature?.hash)).toBe(true);
    for (const r of await Review.find().lean()) {
      expect(
        await Agreement.exists({
          propertyId: r.propertyId,
          tenantId: r.tenantId,
          status: 'signed',
        }),
      ).toBeTruthy();
    }
    const fav = await Property.findOne({ ratingCount: { $gte: 10 }, ratingAvg: { $gte: 4.7 } });
    expect(fav).not.toBeNull();
  });
});
