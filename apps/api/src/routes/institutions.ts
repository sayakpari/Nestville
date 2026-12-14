import { Router } from 'express';
import type { Institution as InstitutionView } from '@nestville/shared';
import { Institution } from '../models/Institution.js';
import { asyncHandler } from '../lib/asyncHandler.js';

export const institutionsRouter = Router();

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** GET /institutions?q= – autocomplete over colleges and offices. */
institutionsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 60) : '';
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
    const filter = q
      ? {
          $or: [
            { name: new RegExp(escapeRegex(q), 'i') },
            { shortName: new RegExp(escapeRegex(q), 'i') },
          ],
        }
      : {};
    const docs = await Institution.find(filter).sort({ name: 1 }).limit(limit).lean();
    const items: InstitutionView[] = docs.map((d) => ({
      id: String(d._id),
      name: d.name,
      shortName: d.shortName,
      type: d.type,
      city: d.city,
      address: d.address,
      location: { lng: d.location?.coordinates[0] ?? 0, lat: d.location?.coordinates[1] ?? 0 },
    }));
    res.json({ items });
  }),
);
