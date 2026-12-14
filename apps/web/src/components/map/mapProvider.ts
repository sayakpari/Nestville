/**
 * MapProvider: where map tiles come from. Default is OpenStreetMap's public tiles (fine for a
 * student project; heavy production use should switch to a tile host with its own key by
 * setting VITE_MAP_TILE_URL / VITE_MAP_ATTRIBUTION). Distances are straight-line ("approx.").
 */
export interface MapProvider {
  tileUrl: string;
  attribution: string;
  maxZoom: number;
}

export const mapProvider: MapProvider = {
  tileUrl:
    (import.meta.env.VITE_MAP_TILE_URL as string | undefined) ??
    'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution:
    (import.meta.env.VITE_MAP_ATTRIBUTION as string | undefined) ??
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  maxZoom: 19,
};

/** Kolkata, used when nothing else is known. */
export const KOLKATA = { lat: 22.5726, lng: 88.3639 };
