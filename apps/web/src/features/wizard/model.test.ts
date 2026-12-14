import { describe, expect, it } from 'vitest';
import { propertyDraftSchema } from '@nestville/shared';
import { STEP_SCHEMAS, defaultValues, fromServer, stepOfPath, toPayload } from './model';

describe('wizard model', () => {
  it('drops half-filled rows from drafts but keeps them when publishing', () => {
    const v = defaultValues('pg');
    v.occupancy = [{ sharing: 2, rent: 4000, deposit: 4000, bedsAvailable: 1 }, { sharing: 3 }];
    v.nearby = [{ kind: 'metro', name: '' }];
    expect(toPayload(v, { draft: true }).occupancy).toHaveLength(1);
    expect(toPayload(v, { draft: true }).nearby).toHaveLength(0);
    expect(toPayload(v, { draft: false }).occupancy).toHaveLength(2);
  });

  it('always produces a body the API accepts as a draft', () => {
    const v = defaultValues('mess');
    v.rules.otherRulesText = 'No loud music\n\n  Keep shoes outside ';
    v.rules.noCurfew = true;
    const body = toPayload(v, { draft: true });
    expect(body.rules?.otherRules).toEqual(['No loud music', 'Keep shoes outside']);
    expect(body.rules?.closingTime).toBeNull();
    expect(propertyDraftSchema.safeParse(body).success).toBe(true);
  });

  it('validates each step with the publish rules', () => {
    const v = defaultValues('pg');
    expect(STEP_SCHEMAS[0].safeParse(toPayload(v, { draft: false })).success).toBe(false); // no gender yet
    v.gender = 'female';
    expect(STEP_SCHEMAS[0].safeParse(toPayload(v, { draft: false })).success).toBe(true);
    const step5 = STEP_SCHEMAS[4].safeParse(toPayload(v, { draft: false }));
    expect(step5.success).toBe(false);
  });

  it('maps API error paths to steps', () => {
    expect(stepOfPath('gender')).toBe(1);
    expect(stepOfPath('photos')).toBe(2);
    expect(stepOfPath('rules.closingTime')).toBe(3);
    expect(stepOfPath('address.pin')).toBe(4);
    expect(stepOfPath('occupancy.0.rent')).toBe(5);
    expect(stepOfPath('utilities.ratePerUnit')).toBe(6);
  });

  it('round-trips a saved listing', () => {
    const { values, media, status } = fromServer({
      type: 'pg',
      gender: 'female',
      rules: { closingTime: null, visitors: 'any', otherRules: ['A', 'B'] },
      location: { lat: 22.5, lng: 88.4 },
      photos: [{ url: '/u/1', key: 'k1' }],
      status: 'live',
    });
    expect(values.rules.noCurfew).toBe(true);
    expect(values.rules.otherRulesText).toBe('A\nB');
    expect(values.location).toEqual({ lat: 22.5, lng: 88.4 });
    expect(media.photos).toHaveLength(1);
    expect(status).toBe('live');
  });
});
