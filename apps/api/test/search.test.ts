import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { costBreakdown } from '@nestville/shared';
import { createApp } from '../src/app.js';
import { Property } from '../src/models/Property.js';
import { useTestDb } from './helpers/db.js';
import { createUser } from './helpers/auth.js';
import { NSEC, createInstitution, createProperty, north } from './helpers/fixtures.js';

useTestDb({ clearAfterEach: false });
const app = createApp();

let nsecId = '';
const ids: Record<string, string> = {};

beforeAll(async () => {
  const nsec = await createInstitution();
  nsecId = String(nsec._id);
  const { id: ownerId } = await createUser('owner');
  const make = async (key: string, over: Record<string, unknown>) => {
    ids[key] = String((await createProperty(ownerId, over))._id);
  };
  // 0.5 km, cheap girls PG, veg food: total 3000 + 1500 = 4500.
  await make('near', { at: north(NSEC, 0.5), title: 'Annapurna girls PG Panchpota' });
  // 2 km, boys mess, metered electricity: total 2500 + 2000 + 60×8 = 4980.
  await make('mess', {
    at: north(NSEC, 2),
    title: 'Boys mess Garia',
    type: 'mess',
    gender: 'male',
    occupancy: [{ sharing: 3, rent: 2500, deposit: 2000, bedsAvailable: 2 }],
    food: { type: 'both', mealsPerDay: 2, chargeMonthly: 2000 },
    utilities: { electricity: 'metered', ratePerUnit: 8 },
    security: { cctv: false, femaleCaretaker: false },
    address: { locality: 'Garia', city: 'Kolkata' },
    rules: { closingTime: '23:00', visitors: 'daytime' },
  });
  // 4 km, flat with low rent but high extras: total 6000 + 2500 maintenance + 500 wifi = 9000.
  await make('flat', {
    at: north(NSEC, 4),
    title: 'Two room flat Kamalgazi',
    type: 'flat',
    gender: 'any',
    occupancy: [{ sharing: 1, rent: 6000, deposit: 12000, bedsAvailable: 1 }],
    food: { type: 'none', mealsPerDay: 0, chargeMonthly: 0 },
    utilities: { electricity: 'included', wifi: true, wifiCharge: 500 },
    maintenanceMonthly: 2500,
    amenities: ['ac', 'wifi'],
    security: { cctv: true, guard: true, femaleCaretaker: false },
    address: { locality: 'Kamalgazi', city: 'Kolkata' },
    rules: { closingTime: null, visitors: 'any' },
    verified: true,
    ratingAvg: 4.8,
    ratingCount: 12,
  });
  // 8 km: outside the default 5 km radius.
  await make('far', {
    at: north(NSEC, 8),
    title: 'Far away PG Salt Lake',
    address: { locality: 'Salt Lake', city: 'Kolkata' },
  });
  // Not live: must never appear.
  await make('draft', { at: north(NSEC, 1), status: 'draft', title: 'Draft PG' });
  await make('paused', { at: north(NSEC, 1), status: 'paused', title: 'Paused PG' });
});

const search = (query: Record<string, unknown>) =>
  request(app).get('/api/v1/properties').query(query);
const titlesOf = (res: request.Response) =>
  (res.body.items as { title: string }[]).map((i) => i.title);
const idsOf = (res: request.Response) => (res.body.items as { id: string }[]).map((i) => i.id);

describe('GET /properties (search)', () => {
  it('finds live listings within 5 km of a college, nearest first', async () => {
    const res = await search({ near: nsecId });
    expect(res.status).toBe(200);
    expect(idsOf(res)).toEqual([ids.near, ids.mess, ids.flat]);
    expect(res.body.total).toBe(3);
    expect(res.body.origin).toMatchObject({ label: 'Netaji Subhash Engineering College' });
    const first = res.body.items[0];
    expect(first.distanceKm).toBeCloseTo(0.5, 1);
    expect(first.commute.mode).toBe('walk');
  });

  it('respects maxDistanceKm and searches by raw coordinates', async () => {
    const res = await search({ lat: NSEC.lat, lng: NSEC.lng, maxDistanceKm: 10 });
    expect(res.body.total).toBe(4);
    const near = await search({ near: nsecId, maxDistanceKm: 1 });
    expect(idsOf(near)).toEqual([ids.near]);
  });

  it('applies the budget to the estimated all-in monthly cost, not the rent', async () => {
    // The flat's rent (6000) is under 8000 but its total (9000) is not.
    const res = await search({ near: nsecId, budgetMax: 8000 });
    expect(idsOf(res)).toEqual([ids.near, ids.mess]);
    const mess = res.body.items[1];
    expect(mess.estimatedMonthlyCost).toBe(4980);
    expect(mess.minRent).toBe(2500);
  });

  it('keeps the MongoDB cost formula in sync with costBreakdown()', async () => {
    const res = await search({ near: nsecId });
    for (const item of res.body.items as { id: string; estimatedMonthlyCost: number }[]) {
      const doc = await Property.findById(item.id).lean();
      expect(item.estimatedMonthlyCost).toBe(costBreakdown(doc!).total);
    }
  });

  it('filters by min/max rent and sorts by rent', async () => {
    const res = await search({ near: nsecId, minRent: 2800, maxRent: 7000, sort: 'rentDesc' });
    expect(idsOf(res)).toEqual([ids.flat, ids.near]);
    const asc = await search({ near: nsecId, sort: 'rentAsc' });
    expect(idsOf(asc)).toEqual([ids.mess, ids.near, ids.flat]);
  });

  it('sorts by cost, rating and newest', async () => {
    expect(idsOf(await search({ near: nsecId, sort: 'cost' }))).toEqual([
      ids.near,
      ids.mess,
      ids.flat,
    ]);
    expect(idsOf(await search({ near: nsecId, sort: 'rating' }))[0]).toBe(ids.flat);
    expect(idsOf(await search({ near: nsecId, sort: 'newest' }))[0]).toBe(ids.flat);
  });

  it('filters by type, gender, food, security, amenities, closing time and verified', async () => {
    expect(idsOf(await search({ near: nsecId, type: 'mess' }))).toEqual([ids.mess]);
    // A girl sees girls-only and mixed listings, not boys-only.
    expect(idsOf(await search({ near: nsecId, gender: 'female' }))).toEqual([ids.near, ids.flat]);
    expect(idsOf(await search({ near: nsecId, food: 'veg' }))).toEqual([ids.near]);
    expect(idsOf(await search({ near: nsecId, food: 'any-food' }))).toEqual([ids.near, ids.mess]);
    expect(idsOf(await search({ near: nsecId, security: 'femaleCaretaker,cctv' }))).toEqual([
      ids.near,
    ]);
    expect(idsOf(await search({ near: nsecId, amenities: 'ac' }))).toEqual([ids.flat]);
    // Gate closes at 22:00 for "near": excluded; no curfew (flat) is always fine.
    expect(idsOf(await search({ near: nsecId, closingAfter: '22:30' }))).toEqual([
      ids.mess,
      ids.flat,
    ]);
    expect(idsOf(await search({ near: nsecId, verifiedOnly: 'true' }))).toEqual([ids.flat]);
    expect(idsOf(await search({ near: nsecId, sharing: 3 }))).toEqual([ids.near, ids.mess]);
  });

  it('searches by place name with the text index when no location is given', async () => {
    const res = await search({ q: 'Kamalgazi' });
    expect(idsOf(res)).toEqual([ids.flat]);
    expect(res.body.items[0].distanceKm).toBeNull();
    const salt = await search({ q: 'Salt Lake' });
    expect(titlesOf(salt)).toEqual(['Far away PG Salt Lake']);
  });

  it('paginates', async () => {
    const res = await search({ near: nsecId, limit: 2, page: 2 });
    expect(res.body).toMatchObject({ total: 3, page: 2, pages: 2, limit: 2 });
    expect(idsOf(res)).toEqual([ids.flat]);
  });

  it('never returns drafts or paused listings, nor exact addresses or pins', async () => {
    const res = await search({ near: nsecId, maxDistanceKm: 20 });
    expect(idsOf(res)).not.toContain(ids.draft);
    expect(idsOf(res)).not.toContain(ids.paused);
    const body = JSON.stringify(res.body);
    expect(body).not.toContain('Secret Lane');
    expect(body).not.toContain('12/3');
    const item = res.body.items[0];
    const exact = north(NSEC, 0.5);
    expect(item.location).not.toEqual(exact);
    expect(Math.abs(item.location.lat - exact.lat)).toBeLessThan(0.002);
  });

  it('rejects bad input with 422', async () => {
    expect((await search({ near: nsecId, minRent: 5000, maxRent: 1000 })).status).toBe(422);
    expect((await search({ lat: 22.5 })).status).toBe(422);
    expect((await search({ sort: 'cheapest' })).status).toBe(422);
    expect((await search({ near: 'not-an-id' })).status).toBe(422);
  });

  it('answers within the 3 s budget', async () => {
    const started = Date.now();
    await search({ near: nsecId, budgetMax: 9000, sort: 'cost' });
    expect(Date.now() - started).toBeLessThan(3000);
  });
});

describe('GET /institutions', () => {
  it('autocompletes by name or short name', async () => {
    await createInstitution({
      name: 'Jadavpur University',
      shortName: 'JU',
      lat: 22.4995,
      lng: 88.3716,
    });
    const res = await request(app).get('/api/v1/institutions').query({ q: 'jadav' });
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0]).toMatchObject({
      shortName: 'JU',
      location: { lat: 22.4995, lng: 88.3716 },
    });
    const short = await request(app).get('/api/v1/institutions').query({ q: 'nsec' });
    expect(short.body.items[0].shortName).toBe('NSEC');
  });
});
