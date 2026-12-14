import type { Institution, PropertyCard } from '@nestville/shared';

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
