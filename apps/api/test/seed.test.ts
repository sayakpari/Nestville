import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '@nestville/shared';
import { seedDatabase } from '../src/seed/index.js';
import { seedDemo } from '../src/seed/demo.js';
import { Agreement, Enquiry, Institution, Property, Review, User } from '../src/models/index.js';
import { createUser } from './helpers/auth.js';
import { createProperty } from './helpers/fixtures.js';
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
    expect(await Institution.countDocuments()).toBe(15);
    expect(await Institution.countDocuments({ city: 'Hyderabad' })).toBe(5);
    expect(await Property.countDocuments({ isSample: true })).toBe(38);
    expect(await Property.countDocuments({ 'address.city': 'Hyderabad' })).toBe(8);
    expect(await User.countDocuments({ isDemo: true })).toBe(2);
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

  it('finds Hyderabad listings near JNTUH, in Telangana', async () => {
    const jntuh = await Institution.findOne({ shortName: 'JNTUH' });
    const res = await request(app)
      .get('/api/v1/properties')
      .query({ near: String(jntuh!._id), maxDistanceKm: 3 });
    expect(res.body.total).toBeGreaterThanOrEqual(2);
    const hyd = await Property.findOne({ 'address.city': 'Hyderabad' }).lean();
    expect(hyd?.address?.state).toBe('Telangana');
  });

  it('seeds demo accounts that can log in with the public password and have things to do', async () => {
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: DEMO_ACCOUNTS.owner, password: DEMO_PASSWORD });
    expect(login.status).toBe(200);
    expect(login.body.user.isDemo).toBe(true);
    const owner = await User.findOne({ email: DEMO_ACCOUNTS.owner });
    const student = await User.findOne({ email: DEMO_ACCOUNTS.student });
    const mine = await Property.find({ ownerId: owner!._id }).lean();
    expect(mine.map((p) => p.status).sort()).toEqual(['draft', 'live', 'live', 'live']);
    expect(
      new Set((await Agreement.find({ tenantId: student!._id }).lean()).map((a) => a.status)),
    ).toEqual(new Set(['approved', 'requested', 'signed']));
    expect(await Enquiry.countDocuments({ ownerId: owner!._id })).toBe(3);
    expect(student!.savedProperties).toHaveLength(3);
    expect(await Review.countDocuments({ tenantId: student!._id })).toBe(1);
  });

  it('demo reset restores the demo accounts without touching anyone else', async () => {
    const owner = (await User.findOne({ email: DEMO_ACCOUNTS.owner }))!;
    const student = (await User.findOne({ email: DEMO_ACCOUNTS.student }))!;
    const seededTitles = (await Property.find({ ownerId: owner._id }).lean()).map((p) => p.title);
    const demoListing = (await Property.findOne({ ownerId: owner._id, status: 'live' }))!;

    // Visitors use the demo accounts...
    await createProperty(owner._id, { title: 'Spam added by a visitor', isSample: true });
    await User.updateOne({ _id: student._id }, { $set: { name: 'Renamed', savedProperties: [] } });
    // ...while a real user goes about their business.
    const real = await createUser('tenant');
    const realOwner = await createUser('owner');
    const realListing = await createProperty(realOwner.user._id, { title: 'A real listing' });
    await Enquiry.create({
      propertyId: realListing._id,
      tenantId: real.user._id,
      ownerId: realOwner.user._id,
      messages: [{ from: real.user._id, text: 'Is a bed free?' }],
    });
    await Enquiry.create({
      propertyId: demoListing._id,
      tenantId: real.user._id,
      ownerId: owner._id,
      messages: [{ from: real.user._id, text: 'Asking the demo owner' }],
    });
    await User.updateOne(
      { _id: real.user._id },
      { $set: { savedProperties: [demoListing._id, realListing._id] } },
    );

    await seedDemo();

    const after = await Property.find({ ownerId: owner._id }).lean();
    expect(after.map((p) => p.title).sort()).toEqual([...seededTitles].sort());
    expect((await User.findById(student._id))!.name).toBe('Demo Student');
    expect((await User.findById(student._id))!.savedProperties).toHaveLength(3);
    // The real user's own data is untouched; only the deleted demo listing left their saved list.
    expect(await Property.exists({ _id: realListing._id })).toBeTruthy();
    expect(await Enquiry.countDocuments({ propertyId: realListing._id })).toBe(1);
    expect(await Enquiry.countDocuments({ tenantId: real.user._id })).toBe(1);
    expect((await User.findById(real.user._id))!.savedProperties.map(String)).toEqual([
      String(realListing._id),
    ]);
    expect(await Enquiry.countDocuments({ ownerId: owner._id })).toBe(3);
  });
});
