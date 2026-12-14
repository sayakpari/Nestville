import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';
import {
  AMENITIES,
  FOOD_TYPES,
  GENDERS,
  HIGHLIGHTS,
  NEARBY_KINDS,
  PROPERTY_STATUSES,
  PROPERTY_TYPES,
  SPACE_TYPES,
  VISITOR_POLICIES,
} from '@nestville/shared';

const media = new Schema(
  {
    url: { type: String, required: true },
    key: { type: String, required: true },
    roomLabel: String,
  },
  { _id: false },
);

const propertySchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '' },
    type: { type: String, enum: PROPERTY_TYPES },
    brokerFree: { type: Boolean, default: true, immutable: true },
    space: { type: String, enum: SPACE_TYPES },
    gender: { type: String, enum: GENDERS },
    highlights: { type: [{ type: String, enum: HIGHLIGHTS }], default: [] },
    basics: {
      guests: Number,
      bedrooms: Number,
      beds: Number,
      bathrooms: Number,
    },
    occupancy: {
      type: [
        new Schema(
          {
            sharing: { type: Number, min: 1, max: 4, required: true },
            rent: { type: Number, min: 0, required: true },
            deposit: { type: Number, min: 0, default: 0 },
            bedsAvailable: { type: Number, min: 0, default: 0 },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    address: {
      line1: String,
      street: String,
      landmark: String,
      locality: { type: String, default: '' },
      city: { type: String, default: 'Kolkata' },
      state: { type: String, default: 'West Bengal' },
      pin: String,
    },
    /** Exact pin, GeoJSON [lng, lat]. Never sent to the public (see propertyView). */
    location: {
      type: { type: String, enum: ['Point'] },
      coordinates: { type: [Number], default: undefined },
    },
    nearestInstitutionId: { type: Schema.Types.ObjectId, ref: 'Institution', default: null },
    photos: { type: [media], default: [] },
    tour360: { type: [media], default: [] },
    videoUrl: { type: String, default: null },
    rules: {
      closingTime: { type: String, default: null },
      visitors: { type: String, enum: VISITOR_POLICIES, default: 'daytime' },
      overnightGuests: { type: Boolean, default: false },
      smoking: { type: Boolean, default: false },
      alcohol: { type: Boolean, default: false },
      quietHours: String,
      otherRules: { type: [String], default: [] },
    },
    security: {
      cctv: { type: Boolean, default: false },
      guard: { type: Boolean, default: false },
      gatedEntry: { type: Boolean, default: false },
      biometricEntry: { type: Boolean, default: false },
      femaleCaretaker: { type: Boolean, default: false },
      fireExit: { type: Boolean, default: false },
      emergencyContact: String,
    },
    utilities: {
      electricity: { type: String, enum: ['included', 'metered'], default: 'included' },
      ratePerUnit: Number,
      inverterBackup: { type: Boolean, default: false },
      inverterCharge: Number,
      wifi: { type: Boolean, default: false },
      wifiCharge: Number,
      water24x7: { type: Boolean, default: true },
    },
    food: {
      type: { type: String, enum: FOOD_TYPES, default: 'none' },
      mealsPerDay: { type: Number, default: 0 },
      chargeMonthly: { type: Number, default: 0 },
      menuNote: String,
    },
    amenities: { type: [{ type: String, enum: AMENITIES }], default: [] },
    maintenanceMonthly: { type: Number, default: 0 },
    nearby: {
      type: [
        new Schema(
          {
            kind: { type: String, enum: NEARBY_KINDS, required: true },
            name: { type: String, required: true },
            distanceKm: { type: Number, required: true },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    status: { type: String, enum: PROPERTY_STATUSES, default: 'draft', index: true },
    rejectionReason: String,
    verified: { type: Boolean, default: false },
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    views: { type: Number, default: 0 },
    isSample: { type: Boolean, default: false },
    publishedAt: Date,
  },
  { timestamps: true },
);

// 2dsphere is sparse for GeoJSON, so drafts without a pin are fine.
propertySchema.index({ location: '2dsphere' });
propertySchema.index({ status: 1, type: 1, gender: 1 });
propertySchema.index(
  { title: 'text', 'address.locality': 'text' },
  { weights: { 'address.locality': 3, title: 1 }, name: 'text_search' },
);

export type PropertyAttrs = InferSchemaType<typeof propertySchema>;
export type PropertyDoc = HydratedDocument<PropertyAttrs>;
export const Property = model('Property', propertySchema);
