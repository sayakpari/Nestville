import {
  costBreakdown,
  type Institution,
  type PropertyCard,
  type PropertyDetail,
} from '@nestville/shared';

export const INSTITUTIONS: Institution[] = [
  {
    id: 'i-nsec',
    name: 'Netaji Subhash Engineering College',
    shortName: 'NSEC',
    type: 'college',
    city: 'Kolkata',
    address: 'Garia',
    location: { lat: 22.4761, lng: 88.4149 },
  },
  {
    id: 'i-ju',
    name: 'Jadavpur University',
    shortName: 'JU',
    type: 'college',
    city: 'Kolkata',
    address: 'Jadavpur',
    location: { lat: 22.4995, lng: 88.3716 },
  },
];

export function sampleCard(over: Partial<PropertyCard> = {}): PropertyCard {
  return {
    id: 'p1',
    title: 'Annapurna Girls PG',
    type: 'pg',
    space: 'shared',
    gender: 'female',
    locality: 'Panchpota',
    city: 'Kolkata',
    photos: [
      { url: '/u/1.webp', key: 'k1' },
      { url: '/u/2.webp', key: 'k2' },
    ],
    has360: false,
    minRent: 2800,
    estimatedMonthlyCost: 4950,
    distanceKm: 0.6,
    commute: { mode: 'walk', minutes: 7, distanceKm: 0.6 },
    ratingAvg: 4.8,
    ratingCount: 12,
    verified: true,
    brokerFree: true,
    isSample: true,
    foodType: 'veg',
    femaleCaretaker: true,
    cctv: true,
    location: { lat: 22.472, lng: 88.412 },
    status: 'live',
    createdAt: new Date().toISOString(),
    ...over,
  };
}

export function sampleDetail(over: Partial<PropertyDetail> = {}): PropertyDetail {
  const base = sampleCard();
  const d: Omit<PropertyDetail, 'costBreakdown'> = {
    ...base,
    description: 'A calm girls PG with home food, close to the college gate.',
    highlights: ['women-safe'],
    basics: { guests: 6, bedrooms: 3, beds: 6, bathrooms: 2 },
    occupancy: [{ sharing: 2, rent: 3200, deposit: 3000, bedsAvailable: 2 }],
    tour360: [],
    videoUrl: null,
    rules: {
      closingTime: '22:00',
      visitors: 'daytime',
      overnightGuests: false,
      smoking: false,
      alcohol: false,
      otherRules: [],
    },
    security: {
      cctv: true,
      guard: false,
      gatedEntry: true,
      biometricEntry: false,
      femaleCaretaker: true,
      fireExit: true,
    },
    utilities: { electricity: 'included', inverterBackup: true, wifi: true, water24x7: true },
    food: { type: 'veg', mealsPerDay: 2, chargeMonthly: 1800 },
    amenities: ['wifi'],
    maintenanceMonthly: 0,
    nearby: [],
    views: 4,
    owner: { id: 'o1', name: 'Ananya Ghosh', phone: null },
    address: { locality: 'Garia', city: 'Kolkata' },
    addressVisible: false,
    nearestInstitutionId: 'i-nsec',
    viewer: {
      isOwner: false,
      isAdmin: false,
      saved: false,
      hasEnquiry: false,
      agreementId: null,
      agreementStatus: null,
      canReview: false,
    },
    updatedAt: new Date('2026-01-01').toISOString(),
    ...over,
  };
  return { ...d, costBreakdown: costBreakdown(d), ...over } as PropertyDetail;
}
