import { describe, expect, it } from 'vitest';
import { EnvSchema } from '../src/config/env.js';

const base = {
  JWT_SECRET: 'x'.repeat(40),
  JWT_REFRESH_SECRET: 'y'.repeat(40),
};

describe('environment variables', () => {
  it('treats empty "KEY=" lines (as in .env.example) as not set', () => {
    // Regression: CI copies .env.example, where SEED_PASSWORD= is empty. It used to become "",
    // which skipped the development default and made the E2E seed fail.
    const env = EnvSchema.parse({
      ...base,
      SEED_PASSWORD: '',
      MONGODB_URI: '',
      CLOUDINARY_CLOUD_NAME: '',
      MAIL_FROM: '',
      SMTP_PORT: '',
      TRUST_PROXY: '',
      PORT: '',
    });
    expect(env.SEED_PASSWORD).toBeUndefined();
    expect(env.MONGODB_URI).toBeUndefined();
    expect(env.CLOUDINARY_CLOUD_NAME).toBeUndefined();
    expect(env.MAIL_FROM).toBe('Nestville <no-reply@nestville.local>');
    expect(env.SMTP_PORT).toBeUndefined();
    expect(env.TRUST_PROXY).toBe(1);
    expect(env.PORT).toBe(4000);
  });

  it('keeps real values', () => {
    const env = EnvSchema.parse({ ...base, SEED_PASSWORD: 'Secret123', TRUST_PROXY: '2' });
    expect(env.SEED_PASSWORD).toBe('Secret123');
    expect(env.TRUST_PROXY).toBe(2);
  });

  it('still rejects an empty CLIENT_URL instead of silently allowing localhost', () => {
    expect(() => EnvSchema.parse({ ...base, CLIENT_URL: '' })).toThrow();
  });
});
