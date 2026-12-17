import type { Types } from 'mongoose';
import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';
import { OCCUPATIONS, PERSON_GENDERS, ROLES } from '@nestville/shared';

const sessionSchema = new Schema(
  {
    hash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
  },
  { _id: false, timestamps: { createdAt: true, updatedAt: false } },
);

const tenantProfileSchema = new Schema(
  {
    occupation: { type: String, enum: OCCUPATIONS, required: true },
    gender: { type: String, enum: PERSON_GENDERS },
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution' },
    organisationName: { type: String, trim: true, maxlength: 120 },
    budgetMax: { type: Number, min: 0 },
  },
  { _id: false },
);

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, default: null },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, required: true, default: 'tenant' },
    emailVerified: { type: Boolean, default: false },
    /** Shared public demo account (set only by the seed): profile and password are locked. */
    isDemo: { type: Boolean, default: false },
    tenantProfile: { type: tenantProfileSchema, default: null },
    savedProperties: [{ type: Schema.Types.ObjectId, ref: 'Property' }],
    /** Hashed refresh tokens, one per signed-in device (max 5), rotated on every refresh. */
    refreshTokens: { type: [sessionSchema], default: [], select: false },
    verifyTokenHash: { type: String, select: false },
    verifyExpires: { type: Date, select: false },
    resetTokenHash: { type: String, select: false },
    resetExpires: { type: Date, select: false },
  },
  { timestamps: true },
);

export type UserAttrs = InferSchemaType<typeof userSchema>;
export type UserDoc = HydratedDocument<UserAttrs>;
export const User = model('User', userSchema);

export const toId = (v: Types.ObjectId | string) => String(v);
