import type { Server } from 'node:http';
import { env } from './config/env.js';
import { connectDb } from './db.js';
import { createApp } from './app.js';

/** Starts listening first (so health checks answer during cold starts), then connects MongoDB. */
export async function startServer(mongoUri: string): Promise<Server> {
  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`Nestville API listening on http://localhost:${env.PORT}/api/v1 (${env.NODE_ENV})`);
  });
  try {
    await connectDb(mongoUri);
    console.log('MongoDB connected');
  } catch (err) {
    console.error('MongoDB connection failed:', err instanceof Error ? err.message : err);
  }

  const shutdown = (signal: string) => {
    console.log(`${signal} received, shutting down`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
  return server;
}
