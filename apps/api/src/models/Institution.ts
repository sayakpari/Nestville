import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';
import { INSTITUTION_TYPES } from '@nestville/shared';

const institutionSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    shortName: { type: String, required: true, trim: true, unique: true },
    type: { type: String, enum: INSTITUTION_TYPES, required: true },
    city: { type: String, required: true },
    address: { type: String, required: true },
    /** GeoJSON Point: coordinates are [longitude, latitude]. */
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true },
    },
  },
  { timestamps: true },
);
institutionSchema.index({ location: '2dsphere' });

export type InstitutionDoc = HydratedDocument<InferSchemaType<typeof institutionSchema>>;
export const Institution = model('Institution', institutionSchema);
