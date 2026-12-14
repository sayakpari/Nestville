import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { cloudinaryConfigured, env } from '../config/env.js';

export interface StoredFile {
  url: string;
  key: string;
}

export interface PutOptions {
  contentType: 'image/jpeg' | 'image/webp' | 'image/png';
  /** Logical folder inside the storage, e.g. "properties/<id>". */
  folder: string;
  /** Fixed name (seed data, so re-running overwrites instead of duplicating). Random if omitted. */
  name?: string;
}

/** Where uploaded images live. LocalStorage in dev, Cloudinary when CLOUDINARY_* is set. */
export interface StorageProvider {
  readonly kind: 'local' | 'cloudinary';
  put(data: Buffer, opts: PutOptions): Promise<StoredFile>;
  remove(key: string): Promise<void>;
}

const extOf = (t: PutOptions['contentType']) =>
  t === 'image/jpeg' ? 'jpg' : t === 'image/png' ? 'png' : 'webp';
const safe = (s: string) => s.replace(/[^a-zA-Z0-9/_-]/g, '');
const randomName = () => randomBytes(12).toString('hex');

/** Saves to UPLOAD_DIR and serves it at /uploads (see app.ts). */
export class LocalStorage implements StorageProvider {
  readonly kind = 'local' as const;
  constructor(private readonly root: string) {}
  async put(data: Buffer, opts: PutOptions): Promise<StoredFile> {
    const key = `${safe(opts.folder)}/${safe(opts.name ?? randomName())}.${extOf(opts.contentType)}`;
    const file = path.join(this.root, key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, data);
    return { key, url: `/uploads/${key}` };
  }
  async remove(key: string): Promise<void> {
    const file = path.resolve(this.root, key);
    if (!file.startsWith(path.resolve(this.root))) return; // never leave the uploads folder
    await unlink(file).catch(() => undefined);
  }
}

/** Signed server-side uploads into the "nestville/" folder of your Cloudinary account. */
export class CloudinaryStorage implements StorageProvider {
  readonly kind = 'cloudinary' as const;
  private async client() {
    const { v2 } = await import('cloudinary');
    v2.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET,
      secure: true,
    });
    return v2;
  }
  async put(data: Buffer, opts: PutOptions): Promise<StoredFile> {
    const cloudinary = await this.client();
    const result = await new Promise<{ secure_url: string; public_id: string }>(
      (resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder: `nestville/${safe(opts.folder)}`,
            public_id: opts.name ? safe(opts.name) : undefined,
            overwrite: Boolean(opts.name),
            resource_type: 'image',
          },
          (err, res) => (err || !res ? reject(err ?? new Error('Upload failed')) : resolve(res)),
        );
        stream.end(data);
      },
    );
    return { url: result.secure_url, key: result.public_id };
  }
  async remove(key: string): Promise<void> {
    if (!key.startsWith('nestville/')) return;
    const cloudinary = await this.client();
    await cloudinary.uploader.destroy(key).catch(() => undefined);
  }
}

let storage: StorageProvider = cloudinaryConfigured
  ? new CloudinaryStorage()
  : new LocalStorage(path.resolve(env.UPLOAD_DIR));
export const getStorage = () => storage;
export const setStorage = (s: StorageProvider) => {
  storage = s;
};
