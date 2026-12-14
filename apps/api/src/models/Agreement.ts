import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';
import { AGREEMENT_STATUSES } from '@nestville/shared';

const signature = new Schema(
  {
    name: { type: String, required: true },
    at: { type: Date, required: true },
    hash: { type: String, required: true },
  },
  { _id: false },
);

const agreementSchema = new Schema(
  {
    propertyId: { type: Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tenantId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sharing: { type: Number, required: true, min: 1, max: 4 },
    rent: { type: Number, required: true },
    deposit: { type: Number, required: true },
    startDate: { type: Date, required: true },
    durationMonths: { type: Number, required: true },
    noticeDays: { type: Number, default: 30 },
    terms: { type: [String], default: [] },
    status: { type: String, enum: AGREEMENT_STATUSES, default: 'requested', index: true },
    tenantSignature: { type: signature, default: null },
    ownerSignature: { type: signature, default: null },
    rejectionReason: String,
    cancelledBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

export type AgreementDoc = HydratedDocument<InferSchemaType<typeof agreementSchema>>;
export const Agreement = model('Agreement', agreementSchema);
