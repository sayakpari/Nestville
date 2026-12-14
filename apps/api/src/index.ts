import { env } from './config/env.js';
import { connectDb } from './db.js';
import { createApp } from './app.js';

const app = createApp();

// Listen first so the health check answers while Atlas is still connecting (Render cold starts).
const server = app.listen(env.PORT, () => {
  console.log(`Nestville API listening on http://localhost:${env.PORT}/api/v1 (${env.NODE_ENV})`);
});

connectDb(env.MONGODB_URI)
  .then(() => console.log('MongoDB connected'))
  .catch((err: unknown) => {
    console.error('MongoDB connection failed:', err instanceof Error ? err.message : err);
  });

function shutdown(signal: string) {
  console.log(`${signal} received, shutting down`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
