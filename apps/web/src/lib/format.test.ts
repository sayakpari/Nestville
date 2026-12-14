import { describe, expect, it } from 'vitest';
import { cardTag, formatINR, formatKm, formatTime } from './format';

describe('format helpers', () => {
  it('shows Guest favourite only with 10+ reviews averaging 4.7+', () => {
    expect(cardTag({ ratingAvg: 4.8, ratingCount: 12, verified: false })).toBe('favourite');
    expect(cardTag({ ratingAvg: 4.9, ratingCount: 9, verified: true })).toBe('verified');
    expect(cardTag({ ratingAvg: 4.6, ratingCount: 50, verified: false })).toBe('new');
  });
  it('formats money, distance and time', () => {
    expect(formatINR(4950)).toBe('₹4,950');
    expect(formatKm(5)).toBe('5 km');
    expect(formatKm(0.56)).toBe('0.6 km');
    expect(formatTime('21:30')).toBe('9:30 pm');
    expect(formatTime(null)).toBeNull();
  });
});
