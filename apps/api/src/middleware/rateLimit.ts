import { rateLimit } from 'express-rate-limit';
import { isProd } from '../config/env.js';

const handler = (message: string) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: isProd ? 20 : 1000,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: { code: 'TOO_MANY_REQUESTS', message } },
  });

/** Login / register / password emails: 20 per 15 min per IP in production (relaxed in dev/tests). */
export const authLimiter = handler('Too many attempts. Please wait a few minutes and try again.');

/** Contact form: 5 per hour per IP in production. */
export const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: isProd ? 5 : 1000,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: { code: 'TOO_MANY_REQUESTS', message: 'Too many messages. Please try again later.' },
  },
});
