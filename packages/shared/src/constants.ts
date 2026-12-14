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

/** Project address used on Contact / Footer (from the project report). */
export const PROJECT_ADDRESS =
  'Netaji Subhash Engineering College, Techno City, Garia, Kolkata 700152';
