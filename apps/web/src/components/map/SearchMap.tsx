import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import L from 'leaflet';
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import type { PropertyCard, SearchResponse } from '@nestville/shared';
import { KOLKATA, mapProvider } from './mapProvider';
import { formatINR, formatINRShort } from '../../lib/format';

const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );

const priceIcon = (label: string) =>
  L.divIcon({
    className: '',
    html: `<span class="nv-price-pin">${escapeHtml(label)}</span>`,
    iconSize: [56, 28],
    iconAnchor: [28, 28],
  });

const collegeIcon = L.divIcon({
  className: '',
  html: '<span class="nv-college-pin" aria-hidden="true">🎓</span>',
  iconSize: [36, 36],
  iconAnchor: [18, 18],
});

function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 1) map.setView(points[0]!, 14);
    else if (points.length > 1)
      map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 15 });
  }, [map, points]);
  return null;
}

interface Props {
  items: PropertyCard[];
  origin: SearchResponse['origin'];
  radiusKm?: number;
  near?: string;
}

/** List/map toggle target: college pin + one price pin per listing (approximate locations). */
export default function SearchMap({ items, origin, radiusKm, near }: Props) {
  const { t } = useTranslation();
  const points = useMemo<[number, number][]>(() => {
    const pts = items.map((p) => [p.location.lat, p.location.lng] as [number, number]);
    if (origin) pts.push([origin.lat, origin.lng]);
    return pts;
  }, [items, origin]);
  const center = origin ?? items[0]?.location ?? KOLKATA;

  return (
    <div className="relative h-[70vh] min-h-[420px] overflow-hidden rounded-2xl shadow-lg">
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={13}
        scrollWheelZoom
        className="h-full w-full"
      >
        <TileLayer
          url={mapProvider.tileUrl}
          attribution={mapProvider.attribution}
          maxZoom={mapProvider.maxZoom}
        />
        <FitBounds points={points} />
        {origin && (
          <>
            <Marker
              position={[origin.lat, origin.lng]}
              icon={collegeIcon}
              title={origin.label}
              zIndexOffset={1000}
            >
              <Popup>{origin.label}</Popup>
            </Marker>
            {radiusKm && (
              <Circle
                center={[origin.lat, origin.lng]}
                radius={radiusKm * 1000}
                pathOptions={{ color: '#9333ea', weight: 1, fillOpacity: 0.04 }}
              />
            )}
          </>
        )}
        {items.map((p) => (
          <Marker
            key={p.id}
            position={[p.location.lat, p.location.lng]}
            icon={priceIcon(formatINRShort(p.estimatedMonthlyCost))}
            title={`${p.title}: ${formatINR(p.estimatedMonthlyCost)}`}
          >
            <Popup>
              <div className="w-48">
                {p.photos[0] && (
                  <img
                    src={p.photos[0].url}
                    alt=""
                    className="mb-2 h-24 w-full rounded object-cover"
                  />
                )}
                <Link
                  to={`/property/${p.id}${near ? `?near=${near}` : ''}`}
                  className="font-semibold text-purple-700"
                >
                  {p.title}
                </Link>
                <p className="m-0 text-xs text-gray-600">
                  {t('card.allIn', { amount: formatINR(p.estimatedMonthlyCost) })}
                </p>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
      <p className="pointer-events-none absolute bottom-2 left-2 z-[400] rounded bg-white/90 px-2 py-1 text-xs text-gray-700">
        {t('search.mapNote')}
      </p>
    </div>
  );
}
