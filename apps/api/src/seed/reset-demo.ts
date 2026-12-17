// `npm run demo:reset`: puts the two public demo accounts (and only them) back to their seeded
// state in whatever MONGODB_URI points at. Run the full seed once before using it.
import mongoose from 'mongoose';
import { cloudinaryConfigured, env, isProd } from '../config/env.js';
import { connectDb } from '../db.js';
import { seedDemo } from './demo.js';

// In production the photos must go to Cloudinary: Render can't serve files from this laptop.
if (isProd && !cloudinaryConfigured) {
  console.error('Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET first.');
  process.exit(1);
}
const uri = env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/nestville';
console.log(`Resetting demo accounts in ${uri.replace(/\/\/[^@]*@/, '//<credentials>@')}`);
await connectDb(uri);
try {
  await seedDemo({ log: console.log });
} finally {
  await mongoose.disconnect();
}
