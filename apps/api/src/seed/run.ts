// `npm run seed`: seeds whatever MONGODB_URI points at (local, or Atlas from your machine).
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDb } from '../db.js';
import { seedDatabase } from './index.js';

const uri = env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/nestville';
console.log(`Seeding ${uri.replace(/\/\/[^@]*@/, '//<credentials>@')}`);
await connectDb(uri);
await seedDatabase({ log: console.log });
await mongoose.disconnect();
