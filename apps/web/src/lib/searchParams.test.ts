import { describe, expect, it } from 'vitest';
import { countFilters, readSearchState, toApiQuery, writeSearchState } from './searchParams';

describe('search URL state', () => {
  it('round-trips through the URL', () => {
    const url =
      'near=abc&nearLabel=NSEC&gender=female&food=veg&amenities=ac,wifi&security=cctv&verifiedOnly=true&sort=cost&view=map';
    const s = readSearchState(new URLSearchParams(url));
    expect(s).toMatchObject({
      near: 'abc',
      gender: 'female',
      amenities: ['ac', 'wifi'],
      security: ['cctv'],
      verifiedOnly: true,
      sort: 'cost',
      view: 'map',
    });
    expect(readSearchState(writeSearchState(s))).toEqual(s);
  });

  it('drops UI-only keys and unknown sorts from the API query', () => {
    const s = readSearchState(new URLSearchParams('near=abc&nearLabel=NSEC&view=map&sort=bogus'));
    expect(toApiQuery(s)).toEqual({ near: 'abc' });
  });

  it('counts active filters', () => {
    expect(countFilters(readSearchState(new URLSearchParams('near=x&q=Garia')))).toBe(0);
    expect(
      countFilters(
        readSearchState(
          new URLSearchParams('type=pg&budgetMax=6000&security=cctv,guard&maxDistanceKm=3'),
        ),
      ),
    ).toBe(5);
  });
});
