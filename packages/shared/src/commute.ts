/** Straight-line commute estimate (the API attaches this to search results and details). */
export type CommuteMode = 'walk' | 'auto-bus' | 'metro';

export interface Commute {
  mode: CommuteMode;
  minutes: number;
  distanceKm: number;
  /** Metro stop used, when mode === 'metro'. */
  via?: string;
}

export const WALK_KMH = 4.5;
export const AUTO_BUS_KMH = 14;
export const METRO_KMH = 25;

export interface NearbyStop {
  kind: string;
  name: string;
  distanceKm: number;
}

export function estimateCommute(distanceKm: number, nearby: NearbyStop[] = []): Commute {
  const d = Math.max(0, distanceKm);
  const round = (n: number) => Math.max(1, Math.round(n));
  if (d <= 1.5) {
    return { mode: 'walk', minutes: round((d / WALK_KMH) * 60), distanceKm: d };
  }
  const metro = nearby
    .filter((n) => n.kind === 'metro' && n.distanceKm <= 1)
    .sort((a, b) => a.distanceKm - b.distanceKm)[0];
  if (metro && d > 4) {
    const walk = (metro.distanceKm / WALK_KMH) * 60;
    const ride = (d / METRO_KMH) * 60;
    return { mode: 'metro', minutes: round(walk + ride + 6), distanceKm: d, via: metro.name };
  }
  return { mode: 'auto-bus', minutes: round((d / AUTO_BUS_KMH) * 60 + 5), distanceKm: d };
}
