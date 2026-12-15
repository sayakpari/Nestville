import type { AgreementStatus } from '@nestville/shared';
import {
  approxLocation,
  costBreakdown,
  estimateCommute,
  type Commute,
  type PropertyCard,
  type PropertyDetail,
} from '@nestville/shared';
import type { PropertyAttrs } from '../models/Property.js';

/** A property as stored (lean object or aggregation result) plus optional computed fields. */
export type PropertyRecord = PropertyAttrs & {
  _id: unknown;
  createdAt?: Date;
  updatedAt?: Date;
  distanceKm?: number | null;
  estimatedMonthlyCost?: number;
  minRent?: number;
};

export const lngLat = (p: { location?: { coordinates?: number[] | null } | null }) => {
  const c = p.location?.coordinates;
  return c && c.length === 2 ? { lng: c[0]!, lat: c[1]! } : null;
};

const round1 = (n: number) => Math.round(n * 10) / 10;

export function commuteFor(
  p: PropertyRecord,
  distanceKm: number | null | undefined,
): Commute | null {
  if (distanceKm === null || distanceKm === undefined) return null;
  return estimateCommute(distanceKm, p.nearby ?? []);
}

/** Public card: locality + city only, location snapped to ~300 m. */
export function toCard(p: PropertyRecord): PropertyCard {
  const exact = lngLat(p);
  const distanceKm = p.distanceKm ?? null;
  const cost = costBreakdown(p);
  return {
    id: String(p._id),
    title: p.title ?? '',
    type: p.type ?? 'pg',
    space: p.space ?? 'room',
    gender: p.gender ?? 'any',
    locality: p.address?.locality ?? '',
    city: p.address?.city ?? '',
    photos: (p.photos ?? []).slice(0, 6).map((m) => ({ url: m.url, key: m.key })),
    has360: (p.tour360 ?? []).length > 0,
    minRent: p.minRent ?? cost.rent,
    estimatedMonthlyCost: p.estimatedMonthlyCost ?? cost.total,
    distanceKm: distanceKm === null ? null : round1(distanceKm),
    commute: commuteFor(p, distanceKm),
    ratingAvg: round1(p.ratingAvg ?? 0),
    ratingCount: p.ratingCount ?? 0,
    verified: Boolean(p.verified),
    brokerFree: p.brokerFree !== false,
    isSample: Boolean(p.isSample),
    foodType: p.food?.type ?? 'none',
    femaleCaretaker: Boolean(p.security?.femaleCaretaker),
    cctv: Boolean(p.security?.cctv),
    location: exact ? approxLocation(exact) : { lat: 0, lng: 0 },
    status: p.status ?? 'draft',
    createdAt: (p.createdAt ?? new Date()).toISOString(),
  };
}

export interface DetailViewer {
  isOwner: boolean;
  isAdmin: boolean;
  saved: boolean;
  hasEnquiry: boolean;
  agreementId: string | null;
  agreementStatus: string | null;
  canReview: boolean;
}

export function toDetail(
  p: PropertyRecord,
  viewer: DetailViewer,
  owner: { id: string; name: string; phone: string | null },
  distanceKm: number | null,
): PropertyDetail {
  const card = toCard({ ...p, distanceKm });
  const addressVisible =
    viewer.isOwner ||
    viewer.isAdmin ||
    viewer.agreementStatus === 'approved' ||
    viewer.agreementStatus === 'signed';
  const exact = lngLat(p);
  const a: Partial<NonNullable<PropertyRecord['address']>> = p.address ?? {};
  return {
    ...card,
    photos: (p.photos ?? []).map((m) => ({ url: m.url, key: m.key })),
    // The exact pin is only for people who may see the full address.
    location: addressVisible && exact ? exact : card.location,
    description: p.description ?? '',
    highlights: (p.highlights ?? []) as PropertyDetail['highlights'],
    basics: {
      guests: p.basics?.guests ?? 0,
      bedrooms: p.basics?.bedrooms ?? 0,
      beds: p.basics?.beds ?? 0,
      bathrooms: p.basics?.bathrooms ?? 0,
    },
    occupancy: (p.occupancy ?? []).map((o) => ({
      sharing: o.sharing,
      rent: o.rent,
      deposit: o.deposit ?? 0,
      bedsAvailable: o.bedsAvailable ?? 0,
    })),
    tour360: (p.tour360 ?? []).map((m) => ({
      url: m.url,
      key: m.key,
      roomLabel: m.roomLabel ?? undefined,
    })),
    videoUrl: p.videoUrl ?? null,
    rules: {
      closingTime: p.rules?.closingTime ?? null,
      visitors: p.rules?.visitors ?? 'daytime',
      overnightGuests: Boolean(p.rules?.overnightGuests),
      smoking: Boolean(p.rules?.smoking),
      alcohol: Boolean(p.rules?.alcohol),
      quietHours: p.rules?.quietHours ?? undefined,
      otherRules: p.rules?.otherRules ?? [],
    },
    security: {
      cctv: Boolean(p.security?.cctv),
      guard: Boolean(p.security?.guard),
      gatedEntry: Boolean(p.security?.gatedEntry),
      biometricEntry: Boolean(p.security?.biometricEntry),
      femaleCaretaker: Boolean(p.security?.femaleCaretaker),
      fireExit: Boolean(p.security?.fireExit),
      emergencyContact: p.security?.emergencyContact ?? undefined,
    },
    utilities: {
      electricity: p.utilities?.electricity ?? 'included',
      ratePerUnit: p.utilities?.ratePerUnit ?? undefined,
      inverterBackup: Boolean(p.utilities?.inverterBackup),
      inverterCharge: p.utilities?.inverterCharge ?? undefined,
      wifi: Boolean(p.utilities?.wifi),
      wifiCharge: p.utilities?.wifiCharge ?? undefined,
      water24x7: p.utilities?.water24x7 !== false,
    },
    food: {
      type: p.food?.type ?? 'none',
      mealsPerDay: p.food?.mealsPerDay ?? 0,
      chargeMonthly: p.food?.chargeMonthly ?? 0,
      menuNote: p.food?.menuNote ?? undefined,
    },
    amenities: p.amenities ?? [],
    maintenanceMonthly: p.maintenanceMonthly ?? 0,
    nearby: (p.nearby ?? []).map((n) => ({ kind: n.kind, name: n.name, distanceKm: n.distanceKm })),
    costBreakdown: costBreakdown(p),
    views: p.views ?? 0,
    owner,
    address: addressVisible
      ? {
          line1: a.line1 ?? undefined,
          street: a.street ?? undefined,
          landmark: a.landmark ?? undefined,
          locality: a.locality ?? '',
          city: a.city ?? '',
          state: a.state ?? undefined,
          pin: a.pin ?? undefined,
        }
      : { locality: a.locality ?? '', city: a.city ?? '' },
    addressVisible,
    nearestInstitutionId: p.nearestInstitutionId ? String(p.nearestInstitutionId) : null,
    viewer: {
      isOwner: viewer.isOwner,
      isAdmin: viewer.isAdmin,
      saved: viewer.saved,
      hasEnquiry: viewer.hasEnquiry,
      agreementId: viewer.agreementId,
      agreementStatus: (viewer.agreementStatus as AgreementStatus | null) ?? null,
      canReview: viewer.canReview,
    },
    updatedAt: (p.updatedAt ?? new Date()).toISOString(),
  };
}
