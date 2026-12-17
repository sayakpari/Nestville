import { existsSync } from 'node:fs';
import { z } from 'zod';

// Node 24 can read .env files natively; no dotenv dependency needed.
if (process.env.NODE_ENV !== 'test' && existsSync('.env')) {
  process.loadEnvFile('.env');
}

const bool = z
  .enum(['true', 'false', '1', '0', ''])
  .optional()
  .transform((v) => v === 'true' || v === '1');

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  /**
   * Proxy hops in front of the API, for req.ip (rate limits) and secure cookies: 1 on Render
   * alone, 2 when browsers come through the Vercel rewrite and then Render's load balancer.
   */
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(1),
  /** Optional in development: `npm run dev` falls back to a local or in-memory MongoDB. */
  MONGODB_URI: z.string().optional(),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  /** Allowed browser origin(s), comma-separated. The first one is used in email links. */
  CLIENT_URL: z
    .string()
    .default('http://localhost:5173')
    .refine((v) => v.split(',').every((o) => /^https?:\/\/[^\s/]+$/.test(o.trim())), {
      message:
        'CLIENT_URL must be one or more origins like https://nestville.vercel.app (comma-separated, no trailing slash)',
    }),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  MAIL_PROVIDER: z.enum(['console', 'resend', 'smtp']).default('console'),
  MAIL_FROM: z.string().default('Nestville <no-reply@nestville.local>'),
  RESEND_API_KEY: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SEED_PASSWORD: z.string().optional(),
  /** true: published listings go live at once (dev). false: they wait for an admin (prod). */
  AUTO_APPROVE: bool,
  /** Folder for LocalStorage uploads (used when Cloudinary is not configured). */
  UPLOAD_DIR: z.string().default('uploads'),
  /** Where the dev mailer writes .eml files. */
  MAIL_DIR: z.string().default('tmp/mail'),
});

export type Env = z.infer<typeof EnvSchema>;

function loadEnv(): Env {
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid environment variables:\n${issues.join('\n')}`);
  }
  return parsed.data;
}

export const env = loadEnv();
export const isProd = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';
export const cloudinaryConfigured = Boolean(
  env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET,
);
