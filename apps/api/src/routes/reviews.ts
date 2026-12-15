import { Router } from 'express';
import type { Types } from 'mongoose';
import {
  reportCreateSchema,
  reviewCreateSchema,
  type Review as ReviewView,
} from '@nestville/shared';
import { Agreement, Property, Report, Review } from '../models/index.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { parse } from '../lib/validate.js';
import { HttpError, notFound } from '../lib/httpError.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { assertId } from '../services/propertyAccess.js';
import { recalcRating } from '../services/ratings.js';

/** "Priya Sharma" → "Priya S." so reviews don't publish full names. */
export const shortName = (name: string) => {
  const [first, ...rest] = name.trim().split(/\s+/);
  const last = rest.at(-1);
  return last ? `${first} ${last[0]!.toUpperCase()}.` : (first ?? 'Tenant');
};

interface ReviewLean {
  _id: Types.ObjectId;
  propertyId: Types.ObjectId;
  tenantId: { _id: Types.ObjectId; name: string } | null;
  rating: number;
  text: string;
  status: ReviewView['status'];
  createdAt: Date;
}

export const toReviewView = (r: ReviewLean, fullName = false): ReviewView => ({
  id: String(r._id),
  propertyId: String(r.propertyId),
  tenant: {
    id: String(r.tenantId?._id ?? ''),
    name: r.tenantId ? (fullName ? r.tenantId.name : shortName(r.tenantId.name)) : 'Former tenant',
  },
  rating: r.rating,
  text: r.text,
  status: r.status,
  createdAt: new Date(r.createdAt).toISOString(),
});

/** /properties/:id/reviews */
export const propertyReviewsRouter = Router({ mergeParams: true });

propertyReviewsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    assertId(id);
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(20, Math.max(1, Number(req.query.limit) || 6));
    const filter = { propertyId: id, status: 'visible' as const };
    const [items, total] = await Promise.all([
      Review.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('tenantId', 'name')
        .lean<ReviewLean[]>(),
      Review.countDocuments(filter),
    ]);
    res.json({
      items: items.map((r) => toReviewView(r)),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
    });
  }),
);

/** Only tenants with a signed agreement for this place can review it, once. */
propertyReviewsRouter.post(
  '/',
  requireRole('tenant'),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    assertId(id);
    const input = parse(reviewCreateSchema, req.body);
    if (!(await Property.exists({ _id: id }))) throw notFound('Property');
    const signed = await Agreement.exists({
      propertyId: id,
      tenantId: req.user!.id,
      status: 'signed',
    });
    if (!signed)
      throw new HttpError(
        403,
        'Only tenants with a signed agreement can review this place',
        'NOT_A_TENANT',
      );
    if (await Review.exists({ propertyId: id, tenantId: req.user!.id })) {
      throw new HttpError(409, 'You have already reviewed this place', 'DUPLICATE');
    }
    const r = await Review.create({ propertyId: id, tenantId: req.user!.id, ...input });
    await recalcRating(id);
    const view = await Review.findById(r._id).populate('tenantId', 'name').lean<ReviewLean>();
    res.status(201).json(toReviewView(view!));
  }),
);

/** POST /properties/:id/reports: any signed-in user can flag a listing (one open report each). */
export const propertyReportsRouter = Router({ mergeParams: true });

propertyReportsRouter.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    assertId(id);
    const { reason } = parse(reportCreateSchema, req.body);
    const p = await Property.findById(id).select('ownerId').lean();
    if (!p) throw notFound('Property');
    if (String(p.ownerId) === req.user!.id)
      throw new HttpError(403, "You can't report your own listing");
    if (await Report.exists({ propertyId: id, reporterId: req.user!.id, status: 'open' })) {
      throw new HttpError(
        409,
        'You have already reported this listing. Our team is looking into it.',
        'DUPLICATE',
      );
    }
    await Report.create({ propertyId: id, reporterId: req.user!.id, reason });
    res.status(201).json({ message: 'Thanks. Our team will review this listing.' });
  }),
);
