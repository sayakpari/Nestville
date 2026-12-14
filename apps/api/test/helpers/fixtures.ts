import type { Types } from 'mongoose';
import { Institution } from '../../src/models/Institution.js';
import { Property } from '../../src/models/Property.js';
import type { StorageProvider, StoredFile, PutOptions } from '../../src/lib/storage.js';

/** NSEC, the origin most search tests measure from. */
export const NSEC = { lat: 22.4761, lng: 88.4149 };

/** Moves a point roughly `km` kilometres north (1° latitude ≈ 111.2 km). */
export const north = (p: { lat: number; lng: number }, km: number) => ({
  lat: p.lat + km / 111.2,
  lng: p.lng,
});

export async function createInstitution(
  over: Partial<{ name: string; shortName: string; lat: number; lng: number }> = {},
) {
  const { lat = NSEC.lat, lng = NSEC.lng } = over;
  return Institution.create({
    name: over.name ?? 'Netaji Subhash Engineering College',
    shortName: over.shortName ?? 'NSEC',
    type: 'college',
    city: 'Kolkata',
    address: 'Garia, Kolkata 700152',
    location: { type: 'Point', coordinates: [lng, lat] },
  });
}

type PropOverrides = Record<string, unknown> & { at?: { lat: number; lng: number } };

/** A complete, publishable, live listing; override any field. */
export async function createProperty(ownerId: Types.ObjectId | string, over: PropOverrides = {}) {
  const { at = NSEC, ...rest } = over;
  return Property.create({
    ownerId,
    title: 'Sample girls PG near the college',
    description:
      'A clean and safe PG with home-cooked food, close to the college gate and the bus stop.',
    type: 'pg',
    space: 'shared',
    gender: 'female',
    highlights: ['women-safe'],
    basics: { guests: 4, bedrooms: 2, beds: 4, bathrooms: 1 },
    occupancy: [
      { sharing: 2, rent: 4000, deposit: 4000, bedsAvailable: 1 },
      { sharing: 3, rent: 3000, deposit: 3000, bedsAvailable: 2 },
    ],
    address: {
      line1: '12/3',
      street: 'Secret Lane',
      landmark: 'Behind the temple',
      locality: 'Panchpota',
      city: 'Kolkata',
      state: 'West Bengal',
      pin: '700152',
    },
    location: { type: 'Point', coordinates: [at.lng, at.lat] },
    photos: [1, 2, 3].map((i) => ({ url: `/uploads/x/${i}.webp`, key: `x/${i}.webp` })),
    rules: { closingTime: '22:00', visitors: 'family-only' },
    security: { cctv: true, femaleCaretaker: true },
    utilities: { electricity: 'included', inverterBackup: false, wifi: false },
    food: { type: 'veg', mealsPerDay: 3, chargeMonthly: 1500 },
    amenities: ['ro-water'],
    maintenanceMonthly: 0,
    status: 'live',
    ...rest,
  });
}

/** Keeps "uploaded" files in memory so tests never touch the disk or Cloudinary. */
export class MemoryStorage implements StorageProvider {
  readonly kind = 'local' as const;
  files = new Map<string, Buffer>();
  removed: string[] = [];
  private n = 0;
  async put(data: Buffer, opts: PutOptions): Promise<StoredFile> {
    this.n += 1;
    const key = `${opts.folder}/${opts.name ?? `file${this.n}`}`;
    this.files.set(key, data);
    return { key, url: `/uploads/${key}` };
  }
  async remove(key: string) {
    this.removed.push(key);
    this.files.delete(key);
  }
}
