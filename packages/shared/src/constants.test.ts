import { describe, expect, it } from 'vitest';
import { PROPERTY_TYPES, ROLES, SEARCH_SORTS } from './index.js';

describe('shared constants', () => {
  it('exposes the three roles from the spec', () => {
    expect(ROLES).toEqual(['tenant', 'owner', 'admin']);
  });
  it('includes the rental property types (no Airbnb options)', () => {
    expect(PROPERTY_TYPES).toEqual(['mess', 'pg', 'flat', 'other']);
  });
  it('supports the extra rent sorts', () => {
    expect(SEARCH_SORTS).toContain('rentAsc');
    expect(SEARCH_SORTS).toContain('rentDesc');
  });
});
