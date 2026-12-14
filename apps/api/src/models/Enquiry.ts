import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';
import { ENQUIRY_STATUSES } from '@nestville/shared';

const enquirySchema = new Schema(
  {
    propertyId: { type: Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    tenantId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: { type: String, enum: ENQUIRY_STATUSES, default: 'open' },
    messages: [
      new Schema(
        {
          from: { type: Schema.Types.ObjectId, ref: 'User', required: true },
          text: { type: String, required: true, maxlength: 2000 },
          at: { type: Date, default: Date.now },
        },
        { _id: false },
      ),
    ],
  },
  { timestamps: true },
);
enquirySchema.index({ propertyId: 1, tenantId: 1 });

export type EnquiryDoc = HydratedDocument<InferSchemaType<typeof enquirySchema>>;
export const Enquiry = model('Enquiry', enquirySchema);
