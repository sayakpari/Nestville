import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import L from 'leaflet';
import { Circle, MapContainer, Marker, Polyline, TileLayer, Tooltip } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { mapProvider } from '../map/mapProvider';

interface Point {
  lat: number;
  lng: number;
}

const homeIcon = L.divIcon({
  className: '',
  html: '<span class="nv-college-pin" style="background:#7c3aed" aria-hidden="true">🏠</span>',
  iconSize: [36, 36],
  iconAnchor: [18, 18],
});
const collegeIcon = L.divIcon({
  className: '',
  html: '<span class="nv-college-pin" aria-hidden="true">🎓</span>',
  iconSize: [36, 36],
  iconAnchor: [18, 18],
});

/** Where the place is, relative to the chosen college. Approximate (300 m circle) until the address is shared. */
export default function LocationMap({
  point,
  exact,
  college,
}: {
  point: Point;
  exact: boolean;
  college: (Point & { name: string }) | null;
}) {
  const { t } = useTranslation();
  const bounds = useMemo(() => {
    const pts: [number, number][] = [[point.lat, point.lng]];
    if (college) pts.push([college.lat, college.lng]);
    return L.latLngBounds(pts).pad(0.35);
  }, [point, college]);
  return (
    <div
      className="h-72 overflow-hidden rounded-xl border border-purple-100"
      role="region"
      aria-label={t('property.mapLabel')}
    >
      <MapContainer bounds={bounds} maxZoom={17} scrollWheelZoom={false} className="h-full w-full">
        <TileLayer
          url={mapProvider.tileUrl}
          attribution={mapProvider.attribution}
          maxZoom={mapProvider.maxZoom}
        />
        {exact ? (
          <Marker position={point} icon={homeIcon} keyboard={false}>
            <Tooltip>{t('property.mapExact')}</Tooltip>
          </Marker>
        ) : (
          <Circle
            center={point}
            radius={300}
            pathOptions={{ color: '#7c3aed', fillColor: '#a78bfa', fillOpacity: 0.3 }}
          >
            <Tooltip>{t('property.mapApprox')}</Tooltip>
          </Circle>
        )}
        {college && (
          <>
            <Marker position={college} icon={collegeIcon} keyboard={false}>
              <Tooltip>{college.name}</Tooltip>
            </Marker>
            <Polyline
              positions={[point, college]}
              pathOptions={{ color: '#db2777', dashArray: '6 8', weight: 3 }}
            />
          </>
        )}
      </MapContainer>
    </div>
  );
}
