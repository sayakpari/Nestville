import { z } from 'zod';
import { REPORT_STATUSES, REVIEW_STATUSES } from '../constants.js';
import { emptyToUndefined, intInRange, optionalText, requiredText } from './common.js';
import { emailSchema, phoneSchema } from './auth.js';

export const enquiryCreateSchema = z.object({ text: requiredText(2, 2000, 'Message') });
export const enquiryMessageSchema = enquiryCreateSchema;

export const agreementRequestSchema = z.object({
  sharing: intInRange(1, 4),
  startDate: z.coerce.date().refine((d) => d.getTime() > Date.now() - 24 * 3600_000, {
    message: 'Start date cannot be in the past',
  }),
  durationMonths: intInRange(1, 36),
});
export type AgreementRequestInput = z.infer<typeof agreementRequestSchema>;

export const agreementApproveSchema = z.object({
  extraTerms: z.array(z.string().trim().min(3).max(300)).max(10).default([]),
  noticeDays: intInRange(7, 90).optional(),
});

export const agreementSignSchema = z.object({
  fullName: requiredText(2, 80, 'Full name'),
  agree: z.literal(true, { error: 'Tick the box to confirm you agree' }),
});

export const agreementRejectSchema = z.object({ reason: optionalText(300) });

export const reviewCreateSchema = z.object({
  rating: intInRange(1, 5),
  text: requiredText(10, 1500, 'Review'),
});

export const reviewModerateSchema = z.object({ status: z.enum(REVIEW_STATUSES) });

export const reportCreateSchema = z.object({ reason: requiredText(5, 500, 'Reason') });
export const reportUpdateSchema = z.object({ status: z.enum(REPORT_STATUSES) });

export const contactSchema = z.object({
  name: requiredText(2, 80, 'Name'),
  email: emailSchema,
  mobile: z.preprocess(emptyToUndefined, phoneSchema.optional()),
  city: optionalText(60),
  message: requiredText(10, 2000, 'Message'),
});
export type ContactInput = z.infer<typeof contactSchema>;
