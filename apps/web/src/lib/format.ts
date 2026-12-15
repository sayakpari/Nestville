import type { Commute } from '@nestville/shared';
import type { TFunction } from 'i18next';

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

/** ₹4,950 */
export const formatINR = (n: number) => inr.format(n);

/** ₹4.9k – short form for map pins. */
export const formatINRShort = (n: number) =>
  n >= 1000 ? `₹${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : `₹${n}`;

/** "1.2 km" (always shown with "approx." nearby: it is straight-line distance). */
export const formatKm = (km: number) =>
  `${Number.isInteger(km) || km >= 10 ? Math.round(km) : km.toFixed(1)} km`;

export function formatCommute(c: Commute | null | undefined, t: TFunction): string | null {
  if (!c) return null;
  return t(`commute.${c.mode}`, { minutes: c.minutes });
}

/** "21:30" → "9:30 pm" */
export function formatTime(hhmm: string | null | undefined): string | null {
  if (!hhmm) return null;
  const [h = 0, m = 0] = hhmm.split(':').map(Number);
  const suffix = h >= 12 ? 'pm' : 'am';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

/** Tag shown on a card: Guest favourite only with ≥ 10 reviews averaging ≥ 4.7. */
export function cardTag(p: {
  ratingAvg: number;
  ratingCount: number;
  verified: boolean;
}): 'favourite' | 'verified' | 'new' {
  if (p.ratingCount >= 10 && p.ratingAvg >= 4.7) return 'favourite';
  return p.verified ? 'verified' : 'new';
}

const IST = 'Asia/Kolkata';

/** 17 Aug 2026 */
export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: IST,
  });

/** 17 Aug 2026, 4:23 pm */
export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: IST,
  });
