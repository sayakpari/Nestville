import sharp from 'sharp';

/**
 * Generated sample photos (flat illustrations, no text, nothing downloaded). Used by the seed so
 * every listing has its own set of pictures we are free to use.
 */
export const SCENES = ['bedroom', 'study', 'dining', 'kitchen', 'bathroom', 'exterior'] as const;
export type Scene = (typeof SCENES)[number];

interface Palette {
  wall: string;
  wall2: string;
  floor: string;
  wood: string;
  accent: string;
  fabric: string;
}

export const PALETTES: Palette[] = [
  {
    wall: '#f3e8ff',
    wall2: '#e9d5ff',
    floor: '#c4a484',
    wood: '#8b5e3c',
    accent: '#7e22ce',
    fabric: '#fde68a',
  },
  {
    wall: '#ecfdf5',
    wall2: '#d1fae5',
    floor: '#a8a29e',
    wood: '#6b4f3a',
    accent: '#0f766e',
    fabric: '#fecaca',
  },
  {
    wall: '#fff7ed',
    wall2: '#ffedd5',
    floor: '#b08968',
    wood: '#7f5539',
    accent: '#c2410c',
    fabric: '#bfdbfe',
  },
];

const W = 1200;
const H = 800;

const windowShape = (x: number, y: number, w: number, h: number, frame: string) => `
  <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#sky)" stroke="${frame}" stroke-width="10"/>
  <line x1="${x + w / 2}" y1="${y}" x2="${x + w / 2}" y2="${y + h}" stroke="${frame}" stroke-width="8"/>
  <line x1="${x}" y1="${y + h / 2}" x2="${x + w}" y2="${y + h / 2}" stroke="${frame}" stroke-width="8"/>
  <circle cx="${x + w * 0.75}" cy="${y + h * 0.28}" r="${h * 0.1}" fill="#fde047" opacity="0.9"/>`;

const room = (p: Palette, body: string) => `
  <rect width="${W}" height="${H}" fill="${p.wall}"/>
  <rect y="${H * 0.68}" width="${W}" height="${H * 0.32}" fill="${p.floor}"/>
  <rect y="${H * 0.66}" width="${W}" height="14" fill="${p.wall2}"/>
  ${body}`;

function scene(kind: Scene, p: Palette): string {
  switch (kind) {
    case 'bedroom':
      return room(
        p,
        `
        ${windowShape(780, 120, 300, 260, '#ffffff')}
        <rect x="140" y="150" width="140" height="110" fill="${p.accent}" opacity="0.25" stroke="${p.wood}" stroke-width="8"/>
        <rect x="120" y="360" width="560" height="60" rx="10" fill="${p.wood}"/>
        <rect x="140" y="400" width="520" height="150" rx="14" fill="#ffffff"/>
        <rect x="300" y="420" width="360" height="130" rx="12" fill="${p.fabric}"/>
        <rect x="160" y="420" width="120" height="60" rx="18" fill="#f8fafc" stroke="#e2e8f0" stroke-width="4"/>
        <rect x="140" y="550" width="20" height="60" fill="${p.wood}"/><rect x="640" y="550" width="20" height="60" fill="${p.wood}"/>
        <rect x="720" y="460" width="120" height="140" rx="6" fill="${p.wood}"/>
        <rect x="760" y="380" width="40" height="80" fill="${p.accent}"/><path d="M740 380 h80 l-20 -50 h-40z" fill="${p.fabric}"/>`,
      );
    case 'study':
      return room(
        p,
        `
        ${windowShape(120, 110, 280, 250, '#ffffff')}
        <rect x="520" y="400" width="520" height="30" rx="6" fill="${p.wood}"/>
        <rect x="540" y="430" width="24" height="170" fill="${p.wood}"/><rect x="996" y="430" width="24" height="170" fill="${p.wood}"/>
        <rect x="660" y="300" width="200" height="110" rx="8" fill="#334155"/><rect x="672" y="312" width="176" height="86" fill="${p.accent}" opacity="0.6"/>
        <rect x="620" y="410" width="280" height="10" fill="#475569"/>
        <rect x="560" y="120" width="440" height="20" fill="${p.wood}"/>
        ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<rect x="${580 + i * 50}" y="${60 + (i % 3) * 8}" width="36" height="${60 - (i % 3) * 8}" fill="${i % 2 ? p.accent : p.fabric}"/>`).join('')}
        <rect x="240" y="440" width="160" height="20" rx="6" fill="${p.accent}"/><rect x="250" y="460" width="16" height="130" fill="#475569"/><rect x="374" y="460" width="16" height="130" fill="#475569"/>
        <rect x="250" y="320" width="140" height="120" rx="12" fill="${p.accent}" opacity="0.85"/>`,
      );
    case 'dining':
      return room(
        p,
        `
        ${windowShape(450, 90, 300, 240, '#ffffff')}
        <line x1="600" y1="0" x2="600" y2="330" stroke="#334155" stroke-width="4"/><path d="M550 330 h100 l-20 -40 h-60z" fill="${p.accent}"/>
        <ellipse cx="600" cy="470" rx="330" ry="60" fill="${p.wood}"/>
        <rect x="430" y="500" width="24" height="120" fill="${p.wood}"/><rect x="746" y="500" width="24" height="120" fill="${p.wood}"/>
        ${[420, 540, 660, 780].map((x) => `<ellipse cx="${x}" cy="460" rx="40" ry="12" fill="#ffffff"/>`).join('')}
        <rect x="140" y="360" width="120" height="240" rx="10" fill="${p.fabric}"/><rect x="940" y="360" width="120" height="240" rx="10" fill="${p.fabric}"/>`,
      );
    case 'kitchen':
      return room(
        p,
        `
        <rect x="80" y="100" width="700" height="170" rx="8" fill="${p.wood}"/>
        ${[0, 1, 2, 3].map((i) => `<rect x="${100 + i * 170}" y="120" width="150" height="130" rx="6" fill="${p.wall2}"/>`).join('')}
        <rect x="80" y="400" width="700" height="30" fill="#64748b"/><rect x="80" y="430" width="700" height="170" fill="${p.wood}"/>
        <rect x="160" y="380" width="160" height="24" rx="4" fill="#1f2937"/>
        <circle cx="200" cy="392" r="10" fill="#f97316"/><circle cx="280" cy="392" r="10" fill="#f97316"/>
        <rect x="460" y="350" width="90" height="50" rx="10" fill="${p.accent}"/>
        <rect x="860" y="200" width="220" height="400" rx="16" fill="#e2e8f0" stroke="#94a3b8" stroke-width="6"/>
        <line x1="860" y1="340" x2="1080" y2="340" stroke="#94a3b8" stroke-width="6"/><rect x="1040" y="250" width="12" height="60" fill="#64748b"/>`,
      );
    case 'bathroom':
      return `
        <rect width="${W}" height="${H}" fill="#f8fafc"/>
        ${Array.from({ length: 12 }, (_, c) => Array.from({ length: 8 }, (_, r) => `<rect x="${c * 100}" y="${r * 100}" width="98" height="98" fill="${(c + r) % 2 ? p.wall : p.wall2}"/>`).join('')).join('')}
        <rect x="160" y="140" width="260" height="200" rx="20" fill="#e0f2fe" stroke="#cbd5e1" stroke-width="10"/>
        <rect x="150" y="380" width="280" height="40" rx="12" fill="#ffffff" stroke="#cbd5e1" stroke-width="6"/>
        <rect x="270" y="420" width="40" height="180" fill="#e2e8f0"/>
        <rect x="700" y="120" width="380" height="500" fill="#e0f2fe" opacity="0.6" stroke="#94a3b8" stroke-width="6"/>
        <circle cx="890" cy="190" r="40" fill="#94a3b8"/>
        ${[0, 1, 2, 3, 4].map((i) => `<line x1="${860 + i * 15}" y1="240" x2="${850 + i * 18}" y2="420" stroke="#38bdf8" stroke-width="4" opacity="0.7"/>`).join('')}
        <rect x="560" y="300" width="80" height="16" rx="8" fill="${p.accent}"/><rect x="570" y="316" width="60" height="90" fill="${p.fabric}"/>`;
    case 'exterior':
      return `
        <rect width="${W}" height="${H}" fill="url(#sky)"/>
        <circle cx="1040" cy="120" r="60" fill="#fde047"/>
        <rect y="640" width="${W}" height="160" fill="#86efac"/><rect y="690" width="${W}" height="110" fill="#a8a29e"/>
        <rect x="320" y="180" width="560" height="470" fill="${p.wall2}" stroke="${p.wood}" stroke-width="6"/>
        <rect x="300" y="160" width="600" height="30" fill="${p.accent}"/>
        ${[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => `<rect x="${360 + c * 130}" y="${220 + r * 120}" width="80" height="80" fill="#bae6fd" stroke="#ffffff" stroke-width="6"/>`).join('')).join('')}
        <rect x="560" y="560" width="80" height="90" fill="${p.wood}"/>
        <rect x="120" y="600" width="160" height="60" fill="none" stroke="#475569" stroke-width="6"/>
        ${[0, 1, 2, 3, 4].map((i) => `<line x1="${130 + i * 35}" y1="600" x2="${130 + i * 35}" y2="660" stroke="#475569" stroke-width="5"/>`).join('')}
        <circle cx="1000" cy="520" r="90" fill="#22c55e"/><rect x="990" y="560" width="20" height="100" fill="#7c4a2d"/>
        <circle cx="160" cy="470" r="70" fill="#16a34a"/><rect x="150" y="500" width="20" height="110" fill="#7c4a2d"/>`;
  }
}

export async function renderPlaceholder(kind: Scene, paletteIndex: number): Promise<Buffer> {
  const p = PALETTES[paletteIndex % PALETTES.length]!;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#93c5fd"/><stop offset="1" stop-color="#e0f2fe"/></linearGradient></defs>
    ${scene(kind, p)}
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 78 }).toBuffer();
}
