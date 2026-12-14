import { describe, expect, it } from 'vitest';
import { stripDangerousKeys } from '../src/middleware/sanitize.js';

describe('stripDangerousKeys', () => {
  it('removes $-operators and dotted keys at any depth', () => {
    const input = {
      email: { $gt: '' },
      ok: 'yes',
      nested: { 'a.b': 1, list: [{ $where: 'x' }, { keep: 1 }] },
    };
    stripDangerousKeys(input);
    expect(input).toEqual({ email: {}, ok: 'yes', nested: { list: [{}, { keep: 1 }] } });
  });
});
