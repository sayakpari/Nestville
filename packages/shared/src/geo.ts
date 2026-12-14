/** Straight-line (great-circle) distance in km. Shown to users as "approx.". */
export function haversineKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Snaps a coordinate to a ~300 m grid, so public pins never reveal the exact building. */
export const APPROX_GRID_DEG = 0.003;
export const approxCoord = (v: number) => Math.round(v / APPROX_GRID_DEG) * APPROX_GRID_DEG;
export const approxLocation = (p: { lat: number; lng: number }) => ({
  lat: Number(approxCoord(p.lat).toFixed(4)),
  lng: Number(approxCoord(p.lng).toFixed(4)),
});
