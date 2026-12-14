import sharp, { type Metadata } from 'sharp';
import { MAX_PANORAMA_BYTES, MAX_PHOTO_BYTES, type MediaKind } from '@nestville/shared';
import { HttpError } from './httpError.js';

export interface ProcessedImage {
  data: Buffer;
  contentType: 'image/jpeg' | 'image/webp';
}

const FORMATS = new Set(['jpeg', 'png', 'webp']);

/**
 * Re-encodes every upload (strips EXIF/GPS, proves it is a real image, caps the size).
 * Photos → WebP ≤1600 px wide. 360° panoramas → JPEG ≤4000×2000, must be ~2:1.
 */
export async function processImage(input: Buffer, kind: MediaKind): Promise<ProcessedImage> {
  const limit = kind === 'tour360' ? MAX_PANORAMA_BYTES : MAX_PHOTO_BYTES;
  if (input.length > limit) {
    throw new HttpError(
      413,
      `Image is too large (max ${Math.round(limit / 1024 / 1024)} MB)`,
      'FILE_TOO_LARGE',
    );
  }
  let meta: Metadata;
  try {
    meta = await sharp(input, { limitInputPixels: 40_000_000 }).metadata();
  } catch {
    throw new HttpError(422, 'That file is not a valid image', 'INVALID_IMAGE');
  }
  if (!meta.format || !FORMATS.has(meta.format) || !meta.width || !meta.height) {
    throw new HttpError(422, 'Use a JPEG, PNG or WebP image', 'INVALID_IMAGE');
  }
  const img = sharp(input, { limitInputPixels: 40_000_000 }).rotate();
  if (kind === 'tour360') {
    const ratio = meta.width / meta.height;
    if (ratio < 1.9 || ratio > 2.1) {
      throw new HttpError(
        422,
        '360° images must be equirectangular panoramas (twice as wide as tall)',
        'NOT_PANORAMA',
      );
    }
    const data = await img
      .resize({ width: 4000, height: 2000, fit: 'fill', withoutEnlargement: true })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
    return { data, contentType: 'image/jpeg' };
  }
  const data = await img
    .resize({ width: 1600, withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();
  return { data, contentType: 'image/webp' };
}
