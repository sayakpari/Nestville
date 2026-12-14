import {
  propertyPublishSchema,
  type Gender,
  type MediaItem,
  type PropertyDraftInput,
  type PropertyType,
  type SpaceType,
} from '@nestville/shared';

export const STEP_COUNT = 6;

/** Everything the wizard edits. Numbers may be undefined while the owner is typing. */
export interface WizardValues {
  type?: PropertyType;
  space?: SpaceType;
  gender?: Gender;
  title: string;
  description: string;
  videoUrl: string;
  highlights: string[];
  rules: {
    closingTime: string;
    noCurfew: boolean;
    visitors: 'none' | 'daytime' | 'family-only' | 'any';
    overnightGuests: boolean;
    smoking: boolean;
    alcohol: boolean;
    quietHours: string;
    otherRulesText: string;
  };
  security: {
    cctv: boolean;
    guard: boolean;
    gatedEntry: boolean;
    biometricEntry: boolean;
    femaleCaretaker: boolean;
    fireExit: boolean;
    emergencyContact: string;
  };
  address: {
    line1: string;
    street: string;
    landmark: string;
    locality: string;
    city: string;
    state: string;
    pin: string;
  };
  location: { lat: number; lng: number } | null;
  nearestInstitutionId: string;
  basics: { guests?: number; bedrooms?: number; beds?: number; bathrooms?: number };
  occupancy: { sharing?: number; rent?: number; deposit?: number; bedsAvailable?: number }[];
  food: {
    type: 'none' | 'veg' | 'both';
    mealsPerDay?: number;
    chargeMonthly?: number;
    menuNote: string;
  };
  utilities: {
    electricity: 'included' | 'metered';
    ratePerUnit?: number;
    inverterBackup: boolean;
    inverterCharge?: number;
    wifi: boolean;
    wifiCharge?: number;
    water24x7: boolean;
  };
  maintenanceMonthly?: number;
  amenities: string[];
  nearby: { kind: string; name: string; distanceKm?: number }[];
}

export interface WizardMedia {
  photos: MediaItem[];
  tour360: MediaItem[];
}

export function defaultValues(type?: PropertyType): WizardValues {
  return {
    type,
    space: type === 'flat' ? 'entire' : type ? 'shared' : undefined,
    gender: undefined,
    title: '',
    description: '',
    videoUrl: '',
    highlights: [],
    rules: {
      closingTime: '22:00',
      noCurfew: type === 'flat',
      visitors: 'daytime',
      overnightGuests: false,
      smoking: false,
      alcohol: false,
      quietHours: '',
      otherRulesText: '',
    },
    security: {
      cctv: false,
      guard: false,
      gatedEntry: false,
      biometricEntry: false,
      femaleCaretaker: false,
      fireExit: false,
      emergencyContact: '',
    },
    address: {
      line1: '',
      street: '',
      landmark: '',
      locality: '',
      city: 'Kolkata',
      state: 'West Bengal',
      pin: '',
    },
    location: null,
    nearestInstitutionId: '',
    basics: {},
    occupancy: [{ sharing: type === 'flat' ? 1 : 2 }],
    food: {
      type: type === 'flat' ? 'none' : 'veg',
      mealsPerDay: type === 'flat' ? 0 : 2,
      chargeMonthly: 0,
      menuNote: '',
    },
    utilities: { electricity: 'included', inverterBackup: false, wifi: false, water24x7: true },
    maintenanceMonthly: 0,
    amenities: [],
    nearby: [],
  };
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const obj = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});

/** Server document (GET /owner/properties/:id) → form values + media. */
export function fromServer(doc: Record<string, unknown>): {
  values: WizardValues;
  media: WizardMedia;
  status: string;
} {
  const d = defaultValues(doc.type as PropertyType | undefined);
  const rules = obj(doc.rules);
  const security = obj(doc.security);
  const address = obj(doc.address);
  const basics = obj(doc.basics);
  const food = obj(doc.food);
  const utilities = obj(doc.utilities);
  const loc = doc.location as { lat: number; lng: number } | null;
  const values: WizardValues = {
    ...d,
    type: (doc.type as PropertyType) ?? undefined,
    space: (doc.space as SpaceType) ?? undefined,
    gender: (doc.gender as Gender) ?? undefined,
    title: str(doc.title),
    description: str(doc.description),
    videoUrl: str(doc.videoUrl),
    highlights: (doc.highlights as string[]) ?? [],
    rules: {
      closingTime: str(rules.closingTime) || '22:00',
      noCurfew:
        rules.closingTime === null || rules.closingTime === undefined
          ? doc.type === 'flat' || 'visitors' in rules
          : false,
      visitors: (rules.visitors as WizardValues['rules']['visitors']) ?? 'daytime',
      overnightGuests: Boolean(rules.overnightGuests),
      smoking: Boolean(rules.smoking),
      alcohol: Boolean(rules.alcohol),
      quietHours: str(rules.quietHours),
      otherRulesText: ((rules.otherRules as string[]) ?? []).join('\n'),
    },
    security: {
      cctv: Boolean(security.cctv),
      guard: Boolean(security.guard),
      gatedEntry: Boolean(security.gatedEntry),
      biometricEntry: Boolean(security.biometricEntry),
      femaleCaretaker: Boolean(security.femaleCaretaker),
      fireExit: Boolean(security.fireExit),
      emergencyContact: str(security.emergencyContact),
    },
    address: {
      line1: str(address.line1),
      street: str(address.street),
      landmark: str(address.landmark),
      locality: str(address.locality),
      city: str(address.city) || 'Kolkata',
      state: str(address.state) || 'West Bengal',
      pin: str(address.pin),
    },
    location: loc && typeof loc.lat === 'number' ? { lat: loc.lat, lng: loc.lng } : null,
    nearestInstitutionId: doc.nearestInstitutionId ? String(doc.nearestInstitutionId) : '',
    basics: {
      guests: num(basics.guests),
      bedrooms: num(basics.bedrooms),
      beds: num(basics.beds),
      bathrooms: num(basics.bathrooms),
    },
    occupancy: ((doc.occupancy as WizardValues['occupancy']) ?? []).length
      ? (doc.occupancy as WizardValues['occupancy'])
      : d.occupancy,
    food: {
      type: (food.type as WizardValues['food']['type']) ?? 'none',
      mealsPerDay: num(food.mealsPerDay),
      chargeMonthly: num(food.chargeMonthly),
      menuNote: str(food.menuNote),
    },
    utilities: {
      electricity: utilities.electricity === 'metered' ? 'metered' : 'included',
      ratePerUnit: num(utilities.ratePerUnit),
      inverterBackup: Boolean(utilities.inverterBackup),
      inverterCharge: num(utilities.inverterCharge),
      wifi: Boolean(utilities.wifi),
      wifiCharge: num(utilities.wifiCharge),
      water24x7: utilities.water24x7 !== false,
    },
    maintenanceMonthly: num(doc.maintenanceMonthly) ?? 0,
    amenities: (doc.amenities as string[]) ?? [],
    nearby: ((doc.nearby as WizardValues['nearby']) ?? []).map((n) => ({
      kind: n.kind,
      name: n.name,
      distanceKm: n.distanceKm,
    })),
  };
  return {
    values,
    media: {
      photos: ((doc.photos as MediaItem[]) ?? []).map((m) => ({ url: m.url, key: m.key })),
      tour360: ((doc.tour360 as MediaItem[]) ?? []).map((m) => ({
        url: m.url,
        key: m.key,
        roomLabel: m.roomLabel,
      })),
    },
    status: str(doc.status) || 'draft',
  };
}

const complete = <T extends object>(row: T, keys: (keyof T)[]) =>
  keys.every((k) => row[k] !== undefined && row[k] !== null && (row[k] as unknown) !== '');

/**
 * Form values → API body. Drafts drop half-filled rows so "Save & Exit" never fails on them;
 * publishing keeps them so the owner sees what is missing.
 */
export function toPayload(
  v: WizardValues,
  { draft }: { draft: boolean },
): PropertyDraftInput & Record<string, unknown> {
  const occupancy = draft
    ? v.occupancy.filter((o) => complete(o, ['sharing', 'rent', 'deposit', 'bedsAvailable']))
    : v.occupancy;
  const nearby = draft
    ? v.nearby.filter((n) => complete(n, ['kind', 'name', 'distanceKm']))
    : v.nearby;
  return {
    title: v.title,
    description: v.description,
    type: v.type,
    space: v.space,
    gender: v.gender,
    highlights: v.highlights as PropertyDraftInput['highlights'],
    videoUrl: v.videoUrl.trim() || null,
    rules: {
      closingTime: v.rules.noCurfew ? null : v.rules.closingTime || null,
      visitors: v.rules.visitors,
      overnightGuests: v.rules.overnightGuests,
      smoking: v.rules.smoking,
      alcohol: v.rules.alcohol,
      quietHours: v.rules.quietHours,
      otherRules: v.rules.otherRulesText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
    },
    security: v.security,
    address: v.address,
    ...(v.location ? { location: v.location } : {}),
    nearestInstitutionId: v.nearestInstitutionId || null,
    basics: v.basics,
    occupancy: occupancy as PropertyDraftInput['occupancy'],
    food: v.food,
    utilities: v.utilities,
    maintenanceMonthly: v.maintenanceMonthly ?? 0,
    amenities: v.amenities as PropertyDraftInput['amenities'],
    nearby: nearby as PropertyDraftInput['nearby'],
  };
}

const p = propertyPublishSchema;
/** What each step must have before "Next" (the publish rules, split by step). */
export const STEP_SCHEMAS = [
  p.pick({ type: true, space: true, gender: true }),
  p.pick({ title: true, description: true }),
  p.pick({ highlights: true, rules: true, security: true }),
  p.pick({ address: true, location: true }),
  p.pick({ basics: true, occupancy: true }),
  p.pick({ food: true, utilities: true, maintenanceMonthly: true, amenities: true, nearby: true }),
] as const;

/** Which step owns a field path from the API ("address.pin" → 4). */
export function stepOfPath(path: string): number {
  const top = path.split('.')[0] ?? '';
  if (['type', 'space', 'gender'].includes(top)) return 1;
  if (['title', 'description', 'photos', 'tour360', 'videoUrl'].includes(top)) return 2;
  if (['highlights', 'rules', 'security'].includes(top)) return 3;
  if (['address', 'location', 'nearestInstitutionId'].includes(top)) return 4;
  if (['basics', 'occupancy'].includes(top)) return 5;
  return 6;
}

/** Form field name for an API path (the form keeps "other rules" as one text box). */
export const formPath = (path: string) =>
  path.startsWith('rules.otherRules')
    ? 'rules.otherRulesText'
    : path.startsWith('location')
      ? 'location'
      : path;
