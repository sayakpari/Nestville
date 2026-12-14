import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, afterEach, beforeAll } from 'vitest';
import '../../src/models/index.js'; // registers every model so its indexes get built

/** One in-memory MongoDB per test file; collections are emptied after each test. */
export function useTestDb({ clearAfterEach = true } = {}) {
  let mongod: MongoMemoryServer;
  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri('nestville-test'));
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
    await mongoose.disconnect();
    await mongod?.stop();
  });
}
