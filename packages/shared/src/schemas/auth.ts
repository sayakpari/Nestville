import { z } from 'zod';
import { OCCUPATIONS, PERSON_GENDERS } from '../constants.js';
import { emptyToUndefined, objectIdSchema, optionalText, requiredText } from './common.js';

export const emailSchema = z
  .string({ error: 'Email is required' })
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter a valid email address').max(254));

export const passwordSchema = z
  .string({ error: 'Password is required' })
  .min(8, 'Use at least 8 characters')
  .max(72, 'Use at most 72 characters')
  .regex(/[A-Za-z]/, 'Include at least one letter')
  .regex(/\d/, 'Include at least one number');

export const phoneSchema = z.preprocess(
  (v) => (typeof v === 'string' ? v.replace(/[\s-]/g, '').replace(/^\+91/, '') : v),
  z.string().regex(/^[6-9]\d{9}$/, 'Enter a 10-digit Indian mobile number'),
);

export const tenantProfileSchema = z.object({
  occupation: z.enum(OCCUPATIONS),
  gender: z.preprocess(emptyToUndefined, z.enum(PERSON_GENDERS).optional()),
  institutionId: z.preprocess(emptyToUndefined, objectIdSchema.optional()),
  organisationName: optionalText(120),
  budgetMax: z.preprocess(emptyToUndefined, z.coerce.number().int().min(0).max(200000).optional()),
});
export type TenantProfileInput = z.infer<typeof tenantProfileSchema>;

export const registerSchema = z.object({
  name: requiredText(2, 80, 'Name'),
  email: emailSchema,
  password: passwordSchema,
  role: z.enum(['tenant', 'owner']),
  phone: z.preprocess(emptyToUndefined, phoneSchema.optional()),
  tenantProfile: tenantProfileSchema.optional(),
});
export type RegisterInput = z.infer<typeof registerSchema>;

/** Client-side sign-up form: adds the confirm-password check. */
export const signUpFormSchema = registerSchema
  .extend({ confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required').max(200),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z.object({
  token: z.string().min(20).max(200),
  password: passwordSchema,
});

export const updateMeSchema = z.object({
  name: requiredText(2, 80, 'Name').optional(),
  phone: z.preprocess((v) => (v === '' ? null : v), phoneSchema.nullable().optional()),
  tenantProfile: tenantProfileSchema.optional(),
});
export type UpdateMeInput = z.infer<typeof updateMeSchema>;
