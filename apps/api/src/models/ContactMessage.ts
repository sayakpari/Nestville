import { Schema, model, type InferSchemaType } from 'mongoose';

const contactMessageSchema = new Schema(
  {
    name: { type: String, required: true, maxlength: 80 },
    email: { type: String, required: true, lowercase: true },
    mobile: String,
    city: String,
    message: { type: String, required: true, maxlength: 2000 },
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    handled: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

export type ContactMessageAttrs = InferSchemaType<typeof contactMessageSchema>;
export const ContactMessage = model('ContactMessage', contactMessageSchema);
