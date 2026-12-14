/**
 * Seed colleges and offices. Coordinates come from OpenStreetMap (Nominatim lookup, Dec 2026);
 * the OSM object for each is listed in DECISIONS.md. GeoJSON order is [lng, lat].
 */
export const INSTITUTIONS = [
  {
    shortName: 'NSEC',
    name: 'Netaji Subhash Engineering College',
    type: 'college',
    address: 'Techno City, Panchpota, Garia, Kolkata 700152',
    lat: 22.4761,
    lng: 88.4149,
  },
  {
    shortName: 'JU',
    name: 'Jadavpur University',
    type: 'college',
    address: '188 Raja S.C. Mallick Road, Jadavpur, Kolkata 700032',
    lat: 22.4995,
    lng: 88.3716,
  },
  {
    shortName: 'HITK',
    name: 'Heritage Institute of Technology',
    type: 'college',
    address: 'Chowbaga Road, Anandapur, Kolkata 700107',
    lat: 22.5172,
    lng: 88.4188,
  },
  {
    shortName: 'IEM',
    name: 'Institute of Engineering & Management',
    type: 'college',
    address: 'Y-12, Sector V, Salt Lake, Kolkata 700091',
    lat: 22.5742,
    lng: 88.4337,
  },
  {
    shortName: 'TMSL',
    name: 'Techno Main Salt Lake',
    type: 'college',
    address: 'EM-4/1, Sector V, Salt Lake, Kolkata 700091',
    lat: 22.5762,
    lng: 88.4271,
  },
  {
    shortName: 'Sector V',
    name: 'Sector V IT Hub, Salt Lake',
    type: 'office',
    address: 'Sector V, Bidhannagar, Kolkata 700091',
    lat: 22.5755,
    lng: 88.4323,
  },
  {
    shortName: "St. Xavier's",
    name: "St. Xavier's College (Autonomous)",
    type: 'college',
    address: '30 Mother Teresa Sarani (Park Street), Kolkata 700016',
    lat: 22.5482,
    lng: 88.3559,
  },
  {
    shortName: 'Presidency',
    name: 'Presidency University',
    type: 'college',
    address: '86/1 College Street, Kolkata 700073',
    lat: 22.5765,
    lng: 88.3635,
  },
  {
    shortName: 'CU',
    name: 'University of Calcutta',
    type: 'college',
    address: '87/1 College Street, Kolkata 700073',
    lat: 22.5749,
    lng: 88.3626,
  },
  {
    shortName: 'IIEST',
    name: 'Indian Institute of Engineering Science and Technology, Shibpur',
    type: 'college',
    address: 'Botanic Garden Road, Shibpur, Howrah 711103',
    lat: 22.5551,
    lng: 88.3058,
  },
] as const;

export type InstitutionShort = (typeof INSTITUTIONS)[number]['shortName'];
