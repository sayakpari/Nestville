import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { afterAll, afterEach, beforeAll } from 'vitest';
import '../../src/models/index.js'; // registers every model so its indexes get built

/**
 * One throwaway database per test file; collections are emptied after each test.
 *
 * Default: an in-memory MongoDB (mongodb-memory-server), as in CI.
 * TEST_MONGODB_URI set (e.g. an Atlas cluster, for machines where Windows Smart App Control
 * blocks the downloaded mongod): each file gets its own uniquely named `nestville-test-*`
 * database on that server, dropped afterwards. The database name in the URI is ignored, so a
 * test run can never touch real data.
 */
export function useTestDb({ clearAfterEach = true } = {}) {
  let stop: (() => Promise<unknown>) | undefined;
  beforeAll(async () => {
    const external = process.env.TEST_MONGODB_URI;
    if (external) {
      const dbName = `nestville-test-${randomBytes(4).toString('hex')}`;
      await mongoose.connect(external, { dbName });
      stop = () => mongoose.connection.dropDatabase();
    } else {
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      const mongod = await MongoMemoryServer.create();
      await mongoose.connect(mongod.getUri('nestville-test'));
      stop = () => mongod.stop();
    }
    // Build indexes (2dsphere, text, unique) before tests use them.
    await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  });
  if (clearAfterEach) {
    afterEach(async () => {
      const cols = await mongoose.connection.db!.collections();
      await Promise.all(cols.map((c) => c.deleteMany({})));
    });
  }
  afterAll(async () => {
    // External: drop the test database while still connected. In-memory: stop after disconnecting.
    if (process.env.TEST_MONGODB_URI) await stop?.();
    await mongoose.disconnect();
    if (!process.env.TEST_MONGODB_URI) await stop?.();
  });
}
