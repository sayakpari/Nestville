import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';
import { REPORT_STATUSES } from '@nestville/shared';

const reportSchema = new Schema(
  {
    propertyId: { type: Schema.Types.ObjectId, ref: 'Property', required: true },
    reporterId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, required: true, maxlength: 500 },
    status: { type: String, enum: REPORT_STATUSES, default: 'open', index: true },
  },
  { timestamps: true },
);

export type ReportDoc = HydratedDocument<InferSchemaType<typeof reportSchema>>;
export const Report = model('Report', reportSchema);
