import { z } from 'zod';
import {
  AMENITIES,
  FOOD_TYPES,
  GENDERS,
  HIGHLIGHTS,
  MIN_PHOTOS_TO_PUBLISH,
  NEARBY_KINDS,
  PROPERTY_TYPES,
  SPACE_TYPES,
  STATUS_ACTIONS,
  VISITOR_POLICIES,
} from '../constants.js';
import {
  emptyToUndefined,
  hhmmSchema,
  intInRange,
  latLngSchema,
  objectIdSchema,
  optionalText,
  requiredText,
} from './common.js';

const money = (max = 500000) => intInRange(0, max);
const optMoney = (max = 500000) => z.preprocess(emptyToUndefined, money(max).optional());

export const occupancyOptionSchema = z.object({
  sharing: intInRange(1, 4),
  rent: intInRange(500, 200000),
  deposit: money(),
  bedsAvailable: intInRange(0, 100),
});
export type OccupancyOption = z.infer<typeof occupancyOptionSchema>;

const occupancyListSchema = z
  .array(occupancyOptionSchema)
  .max(4)
  .refine((list) => new Set(list.map((o) => o.sharing)).size === list.length, {
    message: 'Each sharing type can only be listed once',
  });

const pinSchema = z.string().regex(/^[1-9]\d{5}$/, 'Enter a 6-digit PIN code');

export const addressSchema = z.object({
  line1: requiredText(1, 120, 'Flat / house'),
  street: optionalText(120),
  landmark: optionalText(120),
  locality: requiredText(2, 80, 'Locality'),
  city: requiredText(2, 60, 'City'),
  state: requiredText(2, 60, 'State'),
  pin: pinSchema,
});

const addressDraftSchema = z.object({
  line1: optionalText(120),
  street: optionalText(120),
  landmark: optionalText(120),
  locality: optionalText(80),
  city: optionalText(60),
  state: optionalText(60),
  pin: z.preprocess(emptyToUndefined, pinSchema.optional()),
});

export const basicsSchema = z.object({
  guests: intInRange(1, 200),
  bedrooms: intInRange(0, 100),
  beds: intInRange(1, 200),
  bathrooms: intInRange(0, 100),
});

export const rulesSchema = z.object({
  closingTime: z
    .preprocess(emptyToUndefined, hhmmSchema.nullable().optional())
    .transform((v) => v ?? null),
  visitors: z.enum(VISITOR_POLICIES),
  overnightGuests: z.boolean(),
  smoking: z.boolean(),
  alcohol: z.boolean(),
  quietHours: optionalText(40),
  otherRules: z.array(z.string().trim().min(1).max(200)).max(10).default([]),
});

export const securitySchema = z.object({
  cctv: z.boolean(),
  guard: z.boolean(),
  gatedEntry: z.boolean(),
  biometricEntry: z.boolean(),
  femaleCaretaker: z.boolean(),
  fireExit: z.boolean(),
  emergencyContact: optionalText(40),
});

export const utilitiesSchema = z.object({
  electricity: z.enum(['included', 'metered']),
  ratePerUnit: z.preprocess(emptyToUndefined, z.coerce.number().min(0).max(50).optional()),
  inverterBackup: z.boolean(),
  inverterCharge: optMoney(5000),
  wifi: z.boolean(),
  wifiCharge: optMoney(5000),
  water24x7: z.boolean(),
});

export const foodSchema = z.object({
  type: z.enum(FOOD_TYPES),
  mealsPerDay: intInRange(0, 4),
  chargeMonthly: money(20000),
  menuNote: optionalText(300),
});

export const nearbyPlaceSchema = z.object({
  kind: z.enum(NEARBY_KINDS),
  name: requiredText(2, 80, 'Place name'),
  distanceKm: z.coerce.number().min(0).max(20),
});

/** Only YouTube / Vimeo links, so the detail page can embed them safely. */
export const videoUrlSchema = z
  .string()
  .trim()
  .regex(
    /^https:\/\/(www\.)?(youtube\.com\/watch\?v=[\w-]{6,}|youtu\.be\/[\w-]{6,}|vimeo\.com\/\d+)/,
    'Use a YouTube or Vimeo link',
  );

/** Every field optional: used for drafts ("Save & Exit") and PATCH /properties/:id. */
export const propertyDraftSchema = z.object({
  title: optionalText(100),
  description: optionalText(3000),
  type: z.enum(PROPERTY_TYPES).optional(),
  space: z.enum(SPACE_TYPES).optional(),
  gender: z.enum(GENDERS).optional(),
  highlights: z.array(z.enum(HIGHLIGHTS)).max(2, 'Choose up to 2 highlights').optional(),
  basics: basicsSchema.partial().optional(),
  occupancy: occupancyListSchema.optional(),
  address: addressDraftSchema.optional(),
  location: latLngSchema.optional(),
  nearestInstitutionId: z.preprocess(emptyToUndefined, objectIdSchema.nullable().optional()),
  videoUrl: z.preprocess((v) => (v === '' ? null : v), videoUrlSchema.nullable().optional()),
  rules: rulesSchema.partial().optional(),
  security: securitySchema.partial().optional(),
  utilities: utilitiesSchema.partial().optional(),
  food: foodSchema.partial().optional(),
  amenities: z.array(z.enum(AMENITIES)).max(AMENITIES.length).optional(),
  maintenanceMonthly: optMoney(20000),
  nearby: z.array(nearbyPlaceSchema).max(20).optional(),
});
export type PropertyDraftInput = z.infer<typeof propertyDraftSchema>;

/** What a listing needs before it can be submitted for review / go live. */
export const propertyPublishSchema = z.object({
  title: requiredText(10, 100, 'Title'),
  description: requiredText(30, 3000, 'Description'),
  type: z.enum(PROPERTY_TYPES, { error: 'Choose the type of place' }),
  space: z.enum(SPACE_TYPES, { error: 'Choose what tenants get' }),
  gender: z.enum(GENDERS, { error: 'Choose who can stay' }),
  highlights: z.array(z.enum(HIGHLIGHTS)).max(2),
  basics: basicsSchema,
  occupancy: occupancyListSchema.min(1, 'Add rent for at least one sharing type'),
  address: addressSchema,
  location: latLngSchema,
  photos: z
    .array(z.object({ url: z.string(), key: z.string() }))
    .min(MIN_PHOTOS_TO_PUBLISH, `Add at least ${MIN_PHOTOS_TO_PUBLISH} photos`),
  rules: rulesSchema,
  security: securitySchema,
  utilities: utilitiesSchema.refine(
    (u) => u.electricity !== 'metered' || u.ratePerUnit !== undefined,
    {
      path: ['ratePerUnit'],
      message: 'Enter the rate per unit for metered electricity',
    },
  ),
  food: foodSchema,
  maintenanceMonthly: money(20000),
  amenities: z.array(z.enum(AMENITIES)),
  nearby: z.array(nearbyPlaceSchema),
});

export const statusActionSchema = z.object({
  action: z.enum(STATUS_ACTIONS),
  reason: optionalText(300),
});
export type StatusActionInput = z.infer<typeof statusActionSchema>;

export const mediaUploadFieldsSchema = z.object({
  kind: z.enum(['photo', 'tour360']).default('photo'),
  roomLabel: optionalText(40),
});
