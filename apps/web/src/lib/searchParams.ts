import { SEARCH_SORTS, type SearchSort } from '@nestville/shared';

/** Everything the search page keeps in the URL (all strings/arrays as they appear there). */
export interface SearchState {
  near?: string;
  nearLabel?: string;
  q?: string;
  lat?: string;
  lng?: string;
  maxDistanceKm?: string;
  type?: string;
  gender?: string;
  sharing?: string;
  minRent?: string;
  maxRent?: string;
  budgetMax?: string;
  food?: string;
  amenities: string[];
  security: string[];
  closingAfter?: string;
  verifiedOnly?: boolean;
  sort?: SearchSort;
  page?: string;
  view?: 'list' | 'map';
}

const SCALARS = [
  'near',
  'nearLabel',
  'q',
  'lat',
  'lng',
  'maxDistanceKm',
  'type',
  'gender',
  'sharing',
  'minRent',
  'maxRent',
  'budgetMax',
  'food',
  'closingAfter',
  'page',
] as const;

export function readSearchState(params: URLSearchParams): SearchState {
  const s: SearchState = { amenities: [], security: [] };
  for (const k of SCALARS) {
    const v = params.get(k);
    if (v) s[k] = v;
  }
  s.amenities = (params.get('amenities') ?? '').split(',').filter(Boolean);
  s.security = (params.get('security') ?? '').split(',').filter(Boolean);
  s.verifiedOnly = params.get('verifiedOnly') === 'true';
  const sort = params.get('sort');
  if (sort && (SEARCH_SORTS as readonly string[]).includes(sort)) s.sort = sort as SearchSort;
  s.view = params.get('view') === 'map' ? 'map' : 'list';
  return s;
}

export function writeSearchState(s: SearchState): URLSearchParams {
  const p = new URLSearchParams();
  for (const k of SCALARS) {
    const v = s[k];
    if (v) p.set(k, v);
  }
  if (s.amenities.length) p.set('amenities', s.amenities.join(','));
  if (s.security.length) p.set('security', s.security.join(','));
  if (s.verifiedOnly) p.set('verifiedOnly', 'true');
  if (s.sort) p.set('sort', s.sort);
  if (s.view === 'map') p.set('view', 'map');
  return p;
}

/** Query sent to GET /properties (UI-only keys removed). */
export function toApiQuery(s: SearchState): Record<string, string> {
  const p = writeSearchState({ ...s, view: 'list' });
  p.delete('nearLabel');
  if (!s.near && !s.lat && !s.q && s.sort === 'distance') p.delete('sort');
  return Object.fromEntries(p.entries());
}

/** Number of active filters (for the "Filters (3)" button). */
export function countFilters(s: SearchState): number {
  let n = 0;
  for (const k of [
    'type',
    'gender',
    'sharing',
    'minRent',
    'maxRent',
    'budgetMax',
    'closingAfter',
  ] as const)
    if (s[k]) n++;
  if (s.food && s.food !== 'any') n++;
  if (s.maxDistanceKm && s.maxDistanceKm !== '5') n++;
  if (s.verifiedOnly) n++;
  return n + s.amenities.length + s.security.length;
}

export const searchHref = (s: Partial<SearchState>) =>
  `/search?${writeSearchState({ amenities: [], security: [], ...s }).toString()}`;
