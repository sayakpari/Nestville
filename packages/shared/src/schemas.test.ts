import { describe, expect, it } from 'vitest';
import {
  costBreakdown,
  estimateCommute,
  propertyDraftSchema,
  registerSchema,
  searchQuerySchema,
  signUpFormSchema,
} from './index.js';

describe('costBreakdown', () => {
  const p = {
    occupancy: [
      { sharing: 2, rent: 4000 },
      { sharing: 1, rent: 6000 },
    ],
    food: { type: 'veg', chargeMonthly: 1200 },
    utilities: {
      electricity: 'metered' as const,
      ratePerUnit: 8,
      inverterBackup: true,
      inverterCharge: 150,
      wifi: true,
      wifiCharge: 200,
    },
    maintenanceMonthly: 100,
  };
  it('uses the cheapest rent and 60 metered units', () => {
    expect(costBreakdown(p)).toEqual({
      sharing: 2,
      rent: 4000,
      food: 1200,
      electricity: 480,
      inverter: 150,
      wifi: 200,
      maintenance: 100,
      total: 6130,
    });
  });
  it('can price a specific sharing type', () => {
    expect(costBreakdown(p, 1).total).toBe(8130);
  });
  it('ignores charges for things not provided', () => {
    const c = costBreakdown({
      occupancy: [{ sharing: 1, rent: 5000 }],
      food: { type: 'none', chargeMonthly: 999 },
      utilities: {
        electricity: 'included',
        inverterBackup: false,
        inverterCharge: 300,
        wifi: false,
        wifiCharge: 300,
      },
    });
    expect(c.total).toBe(5000);
  });
});

describe('estimateCommute', () => {
  it('walks up to 1.5 km at 4.5 km/h', () => {
    expect(estimateCommute(0.9)).toMatchObject({ mode: 'walk', minutes: 12 });
  });
  it('takes an auto/bus at 14 km/h + 5 min otherwise', () => {
    expect(estimateCommute(3.5)).toMatchObject({ mode: 'auto-bus', minutes: 20 });
  });
  it('uses the metro over 4 km when a stop is within 1 km', () => {
    const c = estimateCommute(10, [{ kind: 'metro', name: 'Kavi Nazrul', distanceKm: 0.45 }]);
    expect(c).toMatchObject({ mode: 'metro', via: 'Kavi Nazrul' });
    expect(c.minutes).toBe(Math.round((0.45 / 4.5) * 60 + (10 / 25) * 60 + 6));
  });
  it('does not use a metro stop further than 1 km', () => {
    expect(estimateCommute(10, [{ kind: 'metro', name: 'Far', distanceKm: 1.4 }]).mode).toBe(
      'auto-bus',
    );
  });
});

describe('schemas', () => {
  it('normalises email and rejects weak passwords', () => {
    const ok = registerSchema.parse({
      name: 'Riya Sen',
      email: ' Riya@Example.COM ',
      password: 'secret123',
      role: 'tenant',
    });
    expect(ok.email).toBe('riya@example.com');
    expect(
      registerSchema.safeParse({
        name: 'R S',
        email: 'a@b.co',
        password: 'password',
        role: 'tenant',
      }).success,
    ).toBe(false);
  });
  it('checks confirm password on the sign-up form', () => {
    const r = signUpFormSchema.safeParse({
      name: 'Riya',
      email: 'a@b.co',
      password: 'secret123',
      confirmPassword: 'secret124',
      role: 'owner',
    });
    expect(r.success).toBe(false);
  });
  it('parses URL search params with csv lists and defaults', () => {
    const q = searchQuerySchema.parse({
      amenities: 'ac,wifi',
      security: 'femaleCaretaker',
      minRent: '',
      verifiedOnly: 'true',
      page: '2',
    });
    expect(q).toMatchObject({
      amenities: ['ac', 'wifi'],
      security: ['femaleCaretaker'],
      verifiedOnly: true,
      page: 2,
      maxDistanceKm: 5,
      food: 'any',
    });
    expect(q.minRent).toBeUndefined();
  });
  it('rejects unknown amenities and half a coordinate', () => {
    expect(searchQuerySchema.safeParse({ amenities: 'pool' }).success).toBe(false);
    expect(searchQuerySchema.safeParse({ lat: '22.5' }).success).toBe(false);
  });
  it('lets drafts be partial but limits highlights to 2', () => {
    expect(propertyDraftSchema.safeParse({ title: 'Cosy PG', address: { pin: '' } }).success).toBe(
      true,
    );
    expect(
      propertyDraftSchema.safeParse({ highlights: ['peaceful', 'spacious', 'furnished'] }).success,
    ).toBe(false);
  });
});
