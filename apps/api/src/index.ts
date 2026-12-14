// Production entry (node dist/index.js). Development uses src/dev.ts.
import { env } from './config/env.js';
import { startServer } from './server.js';

if (!env.MONGODB_URI) {
  console.error(
    'MONGODB_URI is not set. Add your MongoDB Atlas connection string to the environment.',
  );
  process.exit(1);
}

await startServer(env.MONGODB_URI);
