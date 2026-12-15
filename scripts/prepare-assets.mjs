// One-off: derives web/seed assets from the legacy images (run: node scripts/prepare-assets.mjs).
// Needs the local legacy-frontend/ folder, which is not in the repository (.gitignore).
// Outputs are committed, so this only needs re-running if the sources change.
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const legacy = 'legacy-frontend/src/assets';
const seedDir = 'apps/api/src/seed/assets';
const webDir = 'apps/web/src/assets';
mkdirSync(seedDir, { recursive: true });

// 1. 360° equirectangular panoramas -> 4000x2000 seed virtual tours
for (const [src, out] of [
  ['herorooms.jpg', 'tour-room-1.jpg'],
  ['heroroom2.jpg', 'tour-room-2.jpg'],
]) {
  const info = await sharp(`${legacy}/${src}`)
    .resize(4000, 2000, { fit: 'fill' })
    .jpeg({ quality: 78, mozjpeg: true })
    .toFile(`${seedDir}/${out}`);
  console.log(out, info.width, info.height, Math.round(info.size / 1024) + 'KB');
}

// 2. Hero background: centre crop of the first panorama (around the horizon, least distorted)
const meta = await sharp(`${legacy}/herorooms.jpg`).metadata();
const cropW = Math.round(meta.width * 0.3);
const cropH = Math.round(cropW * 0.5625);
const left = Math.round((meta.width - cropW) / 2);
const top = Math.round((meta.height - cropH) / 2);
for (const [w, q, name] of [
  [1600, 70, 'hero.webp'],
  [800, 65, 'hero-800.webp'],
]) {
  const info = await sharp(`${legacy}/herorooms.jpg`)
    .extract({ left, top, width: cropW, height: cropH })
    .resize(w)
    .webp({ quality: q })
    .toFile(`${webDir}/${name}`);
  console.log(name, info.width, info.height, Math.round(info.size / 1024) + 'KB');
}
