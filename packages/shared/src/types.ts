/** Response shapes returned by the API (JSON: ids and dates are strings). */
import type {
  AgreementStatus,
  EnquiryStatus,
  FoodType,
  Gender,
  Highlight,
  InstitutionType,
  NearbyKind,
  Occupation,
  PersonGender,
  PropertyStatus,
  PropertyType,
  ReportStatus,
  ReviewStatus,
  Role,
  SpaceType,
  VisitorPolicy,
} from './constants.js';
import type { Commute } from './commute.js';
import type { CostBreakdown } from './cost.js';

export interface ApiErrorBody {
  error: { code: string; message: string; fields?: { path: string; message: string }[] };
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  emailVerified: boolean;
  /** Shared public demo account: name, phone and password can't be changed. */
  isDemo: boolean;
  tenantProfile: {
    occupation: Occupation;
    gender?: PersonGender;
    institutionId?: string;
    organisationName?: string;
    budgetMax?: number;
  } | null;
  savedProperties: string[];
  createdAt: string;
}

export interface AuthResponse {
  user: PublicUser;
  accessToken: string;
}

export interface Institution {
  id: string;
  name: string;
  shortName: string;
  type: InstitutionType;
  city: string;
  address: string;
  location: { lat: number; lng: number };
}

export interface MediaItem {
  url: string;
  key: string;
  roomLabel?: string;
}

export interface OccupancyOptionView {
  sharing: number;
  rent: number;
  deposit: number;
  bedsAvailable: number;
}

export interface NearbyPlace {
  kind: NearbyKind;
  name: string;
  distanceKm: number;
}

/** Card shown in search results, Home and saved lists. */
export interface PropertyCard {
  id: string;
  title: string;
  type: PropertyType;
  space: SpaceType;
  gender: Gender;
  locality: string;
  city: string;
  photos: MediaItem[];
  has360: boolean;
  minRent: number;
  estimatedMonthlyCost: number;
  distanceKm: number | null;
  commute: Commute | null;
  ratingAvg: number;
  ratingCount: number;
  verified: boolean;
  brokerFree: boolean;
  isSample: boolean;
  foodType: FoodType;
  femaleCaretaker: boolean;
  cctv: boolean;
  /** Approximate (≈300 m) location, for map pins. */
  location: { lat: number; lng: number };
  status: PropertyStatus;
  createdAt: string;
}

export interface PropertyDetail extends Omit<PropertyCard, 'photos'> {
  description: string;
  highlights: Highlight[];
  basics: { guests: number; bedrooms: number; beds: number; bathrooms: number };
  occupancy: OccupancyOptionView[];
  photos: MediaItem[];
  tour360: MediaItem[];
  videoUrl: string | null;
  rules: {
    closingTime: string | null;
    visitors: VisitorPolicy;
    overnightGuests: boolean;
    smoking: boolean;
    alcohol: boolean;
    quietHours?: string;
    otherRules: string[];
  };
  security: {
    cctv: boolean;
    guard: boolean;
    gatedEntry: boolean;
    biometricEntry: boolean;
    femaleCaretaker: boolean;
    fireExit: boolean;
    emergencyContact?: string;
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
  food: { type: FoodType; mealsPerDay: number; chargeMonthly: number; menuNote?: string };
  amenities: string[];
  maintenanceMonthly: number;
  nearby: NearbyPlace[];
  costBreakdown: CostBreakdown;
  views: number;
  owner: { id: string; name: string; phone: string | null };
  /** Full address + exact pin: only for the owner, admins and tenants with an approved agreement. */
  address: {
    line1?: string;
    street?: string;
    landmark?: string;
    locality: string;
    city: string;
    state?: string;
    pin?: string;
  };
  addressVisible: boolean;
  nearestInstitutionId: string | null;
  viewer: {
    isOwner: boolean;
    isAdmin: boolean;
    saved: boolean;
    hasEnquiry: boolean;
    agreementId: string | null;
    agreementStatus: AgreementStatus | null;
    canReview: boolean;
  };
  updatedAt: string;
}

export interface SearchResponse extends Paginated<PropertyCard> {
  origin: { lat: number; lng: number; label: string } | null;
}

export interface EnquiryMessage {
  from: string;
  fromRole: 'tenant' | 'owner';
  text: string;
  at: string;
}

export interface Enquiry {
  id: string;
  property: { id: string; title: string; locality: string };
  tenant: { id: string; name: string };
  owner: { id: string; name: string };
  status: EnquiryStatus;
  messages: EnquiryMessage[];
  updatedAt: string;
}

export interface Signature {
  name: string;
  at: string;
  hash: string;
}

export interface Agreement {
  id: string;
  property: { id: string; title: string; locality: string; city: string; address?: string };
  owner: { id: string; name: string; email?: string; phone?: string | null };
  tenant: { id: string; name: string; email?: string; phone?: string | null };
  sharing: number;
  rent: number;
  deposit: number;
  startDate: string;
  durationMonths: number;
  noticeDays: number;
  terms: string[];
  status: AgreementStatus;
  tenantSignature: Signature | null;
  ownerSignature: Signature | null;
  rejectionReason?: string;
  cancelledBy?: 'tenant' | 'owner';
  /** What the viewer may do next. */
  can: { approve: boolean; reject: boolean; sign: boolean; cancel: boolean; downloadPdf: boolean };
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  propertyId: string;
  tenant: { id: string; name: string };
  rating: number;
  text: string;
  status: ReviewStatus;
  createdAt: string;
}

export interface ReportItem {
  id: string;
  property: { id: string; title: string };
  reporter: { id: string; name: string };
  reason: string;
  status: ReportStatus;
  createdAt: string;
}

export interface ContactMessageItem {
  id: string;
  name: string;
  email: string;
  mobile?: string;
  city?: string;
  message: string;
  createdAt: string;
}

export interface OwnerListing extends PropertyCard {
  views: number;
  enquiries: number;
  agreementRequests: number;
  updatedAt: string;
  occupancy: OccupancyOptionView[];
  /** Set when an admin rejected the listing. */
  rejectionReason: string | null;
}

export interface OwnerStats {
  totals: {
    listings: number;
    live: number;
    views: number;
    enquiries: number;
    agreementRequests: number;
  };
  listings: {
    id: string;
    title: string;
    status: PropertyStatus;
    views: number;
    enquiries: number;
    agreementRequests: number;
  }[];
}

export interface AdminStats {
  users: Record<string, number>;
  properties: Record<string, number>;
  agreements: Record<string, number>;
  openReports: number;
  contactMessages: number;
  newContactMessages: number;
  reviews: number;
  hiddenReviews: number;
}

export interface AdminReview extends Review {
  property: { id: string; title: string };
}

export interface ContactMessageItem {
  id: string;
  name: string;
  email: string;
  mobile?: string;
  city?: string;
  message: string;
  handled: boolean;
  createdAt: string;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  emailVerified: boolean;
  createdAt: string;
}

export interface AdminListing extends PropertyCard {
  owner: { id: string; name: string; email: string };
  rejectionReason: string | null;
  openReports: number;
  updatedAt: string;
}
