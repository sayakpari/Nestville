import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import L from 'leaflet';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { KOLKATA, mapProvider } from '../../components/map/mapProvider';

interface LatLng {
  lat: number;
  lng: number;
}

interface Props {
  value: LatLng | null;
  onChange: (v: LatLng) => void;
  /** Where to centre the map before a pin exists (e.g. the chosen college). */
  fallback?: LatLng | null;
  college?: (LatLng & { name: string }) | null;
}

const pinIcon = L.divIcon({
  className: '',
  html: '<span class="nv-college-pin" style="background:#7e22ce" aria-hidden="true">🏠</span>',
  iconSize: [36, 36],
  iconAnchor: [18, 18],
});
const collegeIcon = L.divIcon({
  className: '',
  html: '<span class="nv-college-pin" aria-hidden="true">🎓</span>',
  iconSize: [36, 36],
  iconAnchor: [18, 18],
});

/** ~50 m in degrees at Kolkata's latitude. */
const NUDGE = 0.00045;
const round = (n: number) => Math.round(n * 1e6) / 1e6;

function ClickToPlace({ onPick }: { onPick: (v: LatLng) => void }) {
  useMapEvents({ click: (e) => onPick({ lat: round(e.latlng.lat), lng: round(e.latlng.lng) }) });
  return null;
}

function Recenter({ to }: { to: LatLng }) {
  const map = useMap();
  const last = useRef<string>('');
  useEffect(() => {
    const k = `${to.lat},${to.lng}`;
    if (k !== last.current) {
      last.current = k;
      map.setView([to.lat, to.lng], Math.max(map.getZoom(), 15));
    }
  }, [map, to]);
  return null;
}

/** Draggable Leaflet pin (click the map, drag the pin, nudge with buttons or use GPS). */
export default function LocationPicker({ value, onChange, fallback, college }: Props) {
  const { t } = useTranslation();
  const center = value ?? fallback ?? KOLKATA;
  const handlers = useMemo(
    () => ({
      dragend: (e: L.LeafletEvent) => {
        const p = (e.target as L.Marker).getLatLng();
        onChange({ lat: round(p.lat), lng: round(p.lng) });
      },
    }),
    [onChange],
  );
  const nudge = (dLat: number, dLng: number) => {
    const base = value ?? center;
    onChange({ lat: round(base.lat + dLat), lng: round(base.lng + dLng) });
  };
  const useGps = () =>
    navigator.geolocation?.getCurrentPosition((pos) =>
      onChange({ lat: round(pos.coords.latitude), lng: round(pos.coords.longitude) }),
    );

  return (
    <div>
      <div className="h-72 overflow-hidden rounded-lg border border-gray-300 sm:h-80">
        <MapContainer
          center={[center.lat, center.lng]}
          zoom={value ? 16 : 14}
          className="h-full w-full"
        >
          <TileLayer
            url={mapProvider.tileUrl}
            attribution={mapProvider.attribution}
            maxZoom={mapProvider.maxZoom}
          />
          <ClickToPlace onPick={onChange} />
          <Recenter to={center} />
          {college && (
            <Marker position={[college.lat, college.lng]} icon={collegeIcon} title={college.name} />
          )}
          {value && (
            <Marker
              position={[value.lat, value.lng]}
              icon={pinIcon}
              draggable
              eventHandlers={handlers}
              title={t('wizard.address.pinTitle')}
            />
          )}
        </MapContainer>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-gray-700">{t('wizard.address.nudge')}</span>
        {(
          [
            ['↑', NUDGE, 0, 'north'],
            ['↓', -NUDGE, 0, 'south'],
            ['←', 0, -NUDGE, 'west'],
            ['→', 0, NUDGE, 'east'],
          ] as const
        ).map(([sym, dLat, dLng, dir]) => (
          <button
            key={dir}
            type="button"
            onClick={() => nudge(dLat, dLng)}
            aria-label={t(`wizard.address.move.${dir}`)}
            className="h-11 w-11 rounded-lg border border-gray-300 bg-white text-lg hover:bg-purple-50"
          >
            {sym}
          </button>
        ))}
        <button
          type="button"
          onClick={useGps}
          className="min-h-11 rounded-lg border border-purple-500 px-3 font-medium text-purple-700 hover:bg-purple-50"
        >
          {t('wizard.address.useGps')}
        </button>
      </div>
      <p className="mt-1 text-xs text-gray-600" aria-live="polite">
        {value
          ? t('wizard.address.pinAt', { lat: value.lat.toFixed(5), lng: value.lng.toFixed(5) })
          : t('wizard.address.pinHint')}
      </p>
    </div>
  );
}
