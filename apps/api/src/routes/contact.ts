import { Router } from 'express';
import { contactSchema } from '@nestville/shared';
import { ContactMessage } from '../models/ContactMessage.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { parse } from '../lib/validate.js';
import { contactLimiter } from '../middleware/rateLimit.js';

export const contactRouter = Router();

contactRouter.post(
  '/',
  contactLimiter,
  asyncHandler(async (req, res) => {
    const input = parse(contactSchema, req.body);
    await ContactMessage.create({ ...input, userId: req.user?.id ?? null });
    res.status(201).json({ message: 'Thanks! We will get back to you soon.' });
  }),
);
