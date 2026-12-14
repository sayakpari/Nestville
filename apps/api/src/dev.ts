// Development entry (`npm run dev`). Picks a database without needing any cloud account:
//   1. MONGODB_URI from .env, if set (no automatic seeding: run `npm run seed` yourself);
//   2. otherwise a local MongoDB on 127.0.0.1:27017, if one is running;
//   3. otherwise an in-memory MongoDB, freshly seeded on every start.
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { startServer } from './server.js';

const LOCAL_URI = 'mongodb://127.0.0.1:27017/nestville';

async function canConnect(uri: string): Promise<boolean> {
  const conn = mongoose.createConnection(uri, { serverSelectionTimeoutMS: 1500 });
  try {
    await conn.asPromise();
    return true;
  } catch {
    return false;
  } finally {
    await conn.close().catch(() => undefined);
  }
}

async function resolveDatabase(): Promise<{ uri: string; seed: boolean; label: string }> {
  if (env.MONGODB_URI) return { uri: env.MONGODB_URI, seed: false, label: 'MONGODB_URI' };
  if (await canConnect(LOCAL_URI)) return { uri: LOCAL_URI, seed: false, label: 'local MongoDB' };
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  const mem = await MongoMemoryServer.create();
  const stop = () => void mem.stop();
  process.once('exit', stop);
  return {
    uri: mem.getUri('nestville'),
    seed: true,
    label: 'in-memory MongoDB (data resets on restart)',
  };
}

const db = await resolveDatabase();
console.log(`Database: ${db.label}`);
await startServer(db.uri);
if (db.seed) {
  const { seedDatabase } = await import('./seed/index.js');
  await seedDatabase({ log: console.log }).catch((err: unknown) => {
    console.error('Seeding failed; the API keeps running with whatever data exists.', err);
  });
}
