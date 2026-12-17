import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { defineConfig } from 'vitest/config';

// Tests never read the real .env, except MONGOMS_* (where the local mongod binary lives on
// machines that need it) and TEST_MONGODB_URI (run against a real server instead, e.g. Atlas on
// Windows with Smart App Control, which blocks the downloaded mongod; see test/helpers/db.ts).
const local = existsSync('.env') ? parseEnv(readFileSync('.env', 'utf8')) : {};
const mongoms = Object.fromEntries(
  Object.entries(local).filter(
    ([k, v]) => (k.startsWith('MONGOMS_') || k === 'TEST_MONGODB_URI') && v,
  ),
) as Record<string, string>;

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts', 'src/**/*.test.ts'],
    setupFiles: ['test/setup-env.ts'],
    env: mongoms,
    testTimeout: 30_000,
    hookTimeout: 120_000,
    // Each test file starts its own in-memory MongoDB.
    fileParallelism: false,
  },
});
