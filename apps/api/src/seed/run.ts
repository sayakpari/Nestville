// `npm run seed`: seeds whatever MONGODB_URI points at (local, or Atlas from your machine).
import mongoose from 'mongoose';
import { cloudinaryConfigured, env, isProd } from '../config/env.js';
import { connectDb } from '../db.js';
import { seedDatabase } from './index.js';

// In production the photos must go to Cloudinary: Render can't serve files from this laptop.
if (isProd && !cloudinaryConfigured) {
  console.error('Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET first.');
  process.exit(1);
}
const uri = env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/nestville';
console.log(`Seeding ${uri.replace(/\/\/[^@]*@/, '//<credentials>@')}`);
await connectDb(uri);
await seedDatabase({ log: console.log });
await mongoose.disconnect();
