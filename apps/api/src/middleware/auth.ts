import type { RequestHandler } from 'express';
import type { Role } from '@nestville/shared';
import { verifyAccessToken } from '../lib/tokens.js';
import { HttpError } from '../lib/httpError.js';

/** Reads "Authorization: Bearer <access token>" if present. Never rejects on its own. */
export const authenticate: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    const payload = verifyAccessToken(header.slice(7));
    if (payload) req.user = { id: payload.sub, role: payload.role };
  }
  next();
};

export const requireAuth: RequestHandler = (req, _res, next) => {
  if (!req.user) return next(new HttpError(401, 'Please log in to continue'));
  next();
};

export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) return next(new HttpError(401, 'Please log in to continue'));
    if (!roles.includes(req.user.role))
      return next(new HttpError(403, 'You are not allowed to do this'));
    next();
  };
