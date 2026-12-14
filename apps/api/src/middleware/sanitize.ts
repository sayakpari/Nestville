import type { RequestHandler } from 'express';

/**
 * Removes keys that start with `$` or contain `.` from request input, so user input can never
 * be turned into a MongoDB operator (NoSQL injection). Mutates in place because Express 4
 * exposes req.query as a getter-backed object.
 */
export function stripDangerousKeys(value: unknown, depth = 0): void {
  if (depth > 20 || value === null || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    for (const item of value) stripDangerousKeys(item, depth + 1);
    return;
  }
  for (const key of Object.keys(value)) {
    if (key.startsWith('$') || key.includes('.')) {
      delete (value as Record<string, unknown>)[key];
    } else {
      stripDangerousKeys((value as Record<string, unknown>)[key], depth + 1);
    }
  }
}

export const sanitizeInput: RequestHandler = (req, _res, next) => {
  stripDangerousKeys(req.body);
  stripDangerousKeys(req.query);
  stripDangerousKeys(req.params);
  next();
};
