/** Domain constants shared by the API and the web app. */

export const ROLES = ['tenant', 'owner', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export const OCCUPATIONS = ['student', 'professional', 'other'] as const;
export type Occupation = (typeof OCCUPATIONS)[number];

export const GENDERS = ['male', 'female', 'any'] as const;
export type Gender = (typeof GENDERS)[number];

export const PROPERTY_TYPES = ['mess', 'pg', 'flat', 'other'] as const;
export type PropertyType = (typeof PROPERTY_TYPES)[number];

export const SPACE_TYPES = ['entire', 'room', 'shared'] as const;
export type SpaceType = (typeof SPACE_TYPES)[number];

export const PROPERTY_STATUSES = ['draft', 'pending', 'live', 'paused', 'rejected'] as const;
export type PropertyStatus = (typeof PROPERTY_STATUSES)[number];

export const SHARING_OPTIONS = [1, 2, 3, 4] as const;
export type Sharing = (typeof SHARING_OPTIONS)[number];

export const VISITOR_POLICIES = ['none', 'daytime', 'family-only', 'any'] as const;
export type VisitorPolicy = (typeof VISITOR_POLICIES)[number];

export const FOOD_TYPES = ['none', 'veg', 'both'] as const;
export type FoodType = (typeof FOOD_TYPES)[number];

export const NEARBY_KINDS = [
  'clinic',
  'pharmacy',
  'market',
  'grocery',
  'metro',
  'bus',
  'auto',
] as const;
export type NearbyKind = (typeof NEARBY_KINDS)[number];

export const INSTITUTION_TYPES = ['college', 'office'] as const;
export type InstitutionType = (typeof INSTITUTION_TYPES)[number];

export const AGREEMENT_STATUSES = [
  'requested',
  'approved',
  'rejected',
  'signed',
  'cancelled',
] as const;
export type AgreementStatus = (typeof AGREEMENT_STATUSES)[number];

export const ENQUIRY_STATUSES = ['open', 'replied', 'closed'] as const;
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export const AMENITIES = [
  'ac',
  'wifi',
  'washing-machine',
  'fridge',
  'geyser',
  'attached-bathroom',
  'parking',
  'housekeeping',
  'tv',
  'study-table',
  'wardrobe',
  'lift',
  'power-backup',
  'ro-water',
] as const;
export type Amenity = (typeof AMENITIES)[number];

export const SECURITY_FEATURES = [
  'cctv',
  'guard',
  'gatedEntry',
  'biometricEntry',
  'femaleCaretaker',
  'fireExit',
] as const;
export type SecurityFeature = (typeof SECURITY_FEATURES)[number];

export const SEARCH_SORTS = [
  'distance',
  'cost',
  'rentAsc',
  'rentDesc',
  'rating',
  'newest',
] as const;
export type SearchSort = (typeof SEARCH_SORTS)[number];

export const LANGUAGES = ['en', 'hi', 'bn'] as const;
export type Language = (typeof LANGUAGES)[number];
/** Each language's own name, shown in the language menu. */
export const LANGUAGE_LABELS: Record<Language, string> = {
  en: 'English',
  hi: 'हिन्दी',
  bn: 'বাংলা',
};

/** A tenant's own gender (profile / hero search); properties use GENDERS (male/female/any). */
export const PERSON_GENDERS = ['male', 'female', 'other'] as const;
export type PersonGender = (typeof PERSON_GENDERS)[number];

/** Wizard step 3: "Choose up to 2 highlights" (rental versions of the legacy chips). */
export const HIGHLIGHTS = [
  'peaceful',
  'near-college',
  'budget-friendly',
  'spacious',
  'well-connected',
  'homely-food',
  'women-safe',
  'furnished',
] as const;
export type Highlight = (typeof HIGHLIGHTS)[number];

export const MEDIA_KINDS = ['photo', 'tour360'] as const;
export type MediaKind = (typeof MEDIA_KINDS)[number];
export const MAX_MEDIA_PER_PROPERTY = 15;
export const MIN_PHOTOS_TO_PUBLISH = 3;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const MAX_PANORAMA_BYTES = 10 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const REVIEW_STATUSES = ['visible', 'hidden'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];
export const REPORT_STATUSES = ['open', 'resolved'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const OWNER_STATUS_ACTIONS = ['submit', 'pause', 'resume'] as const;
export const ADMIN_STATUS_ACTIONS = ['approve', 'reject', 'verify', 'unverify'] as const;
export const STATUS_ACTIONS = [...OWNER_STATUS_ACTIONS, ...ADMIN_STATUS_ACTIONS] as const;
export type StatusAction = (typeof STATUS_ACTIONS)[number];

/** Rating threshold for the "Guest favourite" tag on cards. */
export const GUEST_FAVOURITE = { minRating: 4.7, minReviews: 10 } as const;

/** Project address used on Contact / Footer (from the project report). */
export const PROJECT_ADDRESS =
  'Netaji Subhash Engineering College, Techno City, Garia, Kolkata 700152';

/**
 * Public demo accounts for recruiters and visitors (shown on the login page and in the README).
 * The password is public on purpose: the API stops these accounts from changing their name,
 * phone or password, and `npm run demo:reset` puts their data back to the seeded state.
 */
export const DEMO_ACCOUNTS = {
  student: 'demo.student@nestville.dev',
  owner: 'demo.owner@nestville.dev',
} as const;
export const DEMO_PASSWORD = 'Demo@2026';
/** The demo owner's listings go live without review, so cap how many can exist at once. */
export const DEMO_OWNER_MAX_LISTINGS = 10;

/** Cities Nestville covers, with their state (the listing wizard fills the state from the city). */
export const CITY_STATES: Record<string, string> = {
  Kolkata: 'West Bengal',
  Howrah: 'West Bengal',
  Hyderabad: 'Telangana',
};
