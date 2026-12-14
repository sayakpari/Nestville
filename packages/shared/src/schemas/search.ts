import { z } from 'zod';
import { AMENITIES, PROPERTY_TYPES, SEARCH_SORTS, SECURITY_FEATURES } from '../constants.js';
import { hhmmSchema, objectIdSchema } from './common.js';

const csvOf = <T extends readonly [string, ...string[]]>(values: T) =>
  z.preprocess(
    (v) =>
      typeof v === 'string'
        ? v
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : Array.isArray(v)
          ? v
          : undefined,
    z.array(z.enum(values)).optional(),
  );

const boolish = z.preprocess(
  (v) => (v === undefined ? undefined : v === true || v === 'true' || v === '1'),
  z.boolean().optional(),
);

const money = z.coerce.number().int().min(0).max(1_000_000).optional();

export const searchQuerySchema = z.preprocess(
  // URL params arrive as strings; drop empty ones so the defaults apply.
  (raw) =>
    raw && typeof raw === 'object'
      ? Object.fromEntries(Object.entries(raw).filter(([, v]) => v !== '' && v !== undefined))
      : raw,
  z
    .object({
      near: objectIdSchema.optional(),
      lat: z.coerce.number().min(-90).max(90).optional(),
      lng: z.coerce.number().min(-180).max(180).optional(),
      q: z.string().trim().max(80).optional(),
      maxDistanceKm: z.coerce.number().min(0.5).max(50).default(5),
      type: z.enum(PROPERTY_TYPES).optional(),
      gender: z.enum(['male', 'female', 'any']).optional(),
      sharing: z.coerce.number().int().min(1).max(4).optional(),
      minRent: money,
      maxRent: money,
      budgetMax: money,
      food: z.enum(['veg', 'any-food', 'any']).default('any'),
      amenities: csvOf(AMENITIES),
      security: csvOf(SECURITY_FEATURES),
      closingAfter: hhmmSchema.optional(),
      verifiedOnly: boolish,
      sort: z.enum(SEARCH_SORTS).optional(),
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(50).default(12),
    })
    .refine((v) => (v.lat === undefined) === (v.lng === undefined), {
      message: 'lat and lng must be given together',
      path: ['lat'],
    })
    .refine((v) => v.minRent === undefined || v.maxRent === undefined || v.minRent <= v.maxRent, {
      message: 'Minimum rent must not be more than maximum rent',
      path: ['minRent'],
    }),
);
export type SearchQuery = z.infer<typeof searchQuerySchema>;
