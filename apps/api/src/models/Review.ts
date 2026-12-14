import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';
import { REVIEW_STATUSES } from '@nestville/shared';

const reviewSchema = new Schema(
  {
    propertyId: { type: Schema.Types.ObjectId, ref: 'Property', required: true },
    tenantId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    text: { type: String, required: true, maxlength: 1500 },
    status: { type: String, enum: REVIEW_STATUSES, default: 'visible' },
  },
  { timestamps: true },
);
reviewSchema.index({ propertyId: 1, tenantId: 1 }, { unique: true });

export type ReviewDoc = HydratedDocument<InferSchemaType<typeof reviewSchema>>;
export const Review = model('Review', reviewSchema);
