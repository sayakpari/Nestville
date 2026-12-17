// `npm run demo:reset`: puts the two public demo accounts (and only them) back to their seeded
// state in whatever MONGODB_URI points at. Run the full seed once before using it.
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDb } from '../db.js';
import { seedDemo } from './demo.js';

const uri = env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/nestville';
console.log(`Resetting demo accounts in ${uri.replace(/\/\/[^@]*@/, '//<credentials>@')}`);
await connectDb(uri);
try {
  await seedDemo({ log: console.log });
} finally {
  await mongoose.disconnect();
}
