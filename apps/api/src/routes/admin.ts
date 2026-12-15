import { Router } from 'express';
import type { Types } from 'mongoose';
import {
  PROPERTY_STATUSES,
  REPORT_STATUSES,
  REVIEW_STATUSES,
  ROLES,
  reportUpdateSchema,
  reviewModerateSchema,
  type AdminListing,
  type AdminStats,
  type ContactMessageItem,
  type ReportItem,
} from '@nestville/shared';
import { Agreement, ContactMessage, Property, Report, Review, User } from '../models/index.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { parse } from '../lib/validate.js';
import { HttpError, notFound } from '../lib/httpError.js';
import { requireRole } from '../middleware/auth.js';
import { assertId } from '../services/propertyAccess.js';
import { toCard, type PropertyRecord } from '../services/propertyView.js';
import { recalcRating } from '../services/ratings.js';
import { toReviewView } from './reviews.js';

export const adminRouter = Router();
adminRouter.use(requireRole('admin'));

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const countBy = async (
  model: { aggregate: (p: unknown[]) => Promise<{ _id: string; n: number }[]> },
  field: string,
) =>
  Object.fromEntries(
    (await model.aggregate([{ $group: { _id: `$${field}`, n: { $sum: 1 } } }])).map((x) => [
      x._id,
      x.n,
    ]),
  );

adminRouter.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const [
      users,
      properties,
      agreements,
      openReports,
      contactMessages,
      newContactMessages,
      reviews,
      hiddenReviews,
    ] = await Promise.all([
      countBy(User as never, 'role'),
      countBy(Property as never, 'status'),
      countBy(Agreement as never, 'status'),
      Report.countDocuments({ status: 'open' }),
      ContactMessage.countDocuments(),
      ContactMessage.countDocuments({ handled: false }),
      Review.countDocuments(),
      Review.countDocuments({ status: 'hidden' }),
    ]);
    const stats: AdminStats = {
      users,
      properties,
      agreements,
      openReports,
      contactMessages,
      newContactMessages,
      reviews,
      hiddenReviews,
    };
    res.json(stats);
  }),
);

/** Listings by status (default: pending), with owner and open report count. */
adminRouter.get(
  '/properties',
  asyncHandler(async (req, res) => {
    const status = String(req.query.status ?? 'pending');
    const filter: Record<string, unknown> = {};
    if ((PROPERTY_STATUSES as readonly string[]).includes(status)) filter.status = status;
    else if (status === 'reported') {
      filter._id = { $in: await Report.distinct('propertyId', { status: 'open' }) };
    }
    const q = String(req.query.q ?? '')
      .trim()
      .slice(0, 60);
    if (q) filter.title = { $regex: escapeRegex(q), $options: 'i' };
    const docs = await Property.find(filter)
      .sort({ updatedAt: -1 })
      .limit(100)
      .lean<PropertyRecord[]>();
    const ownerIds = [...new Set(docs.map((d) => String(d.ownerId)))];
    const [owners, reports] = await Promise.all([
      User.find({ _id: { $in: ownerIds } })
        .select('name email')
        .lean(),
      Report.aggregate<{ _id: Types.ObjectId; n: number }>([
        { $match: { status: 'open', propertyId: { $in: docs.map((d) => d._id) } } },
        { $group: { _id: '$propertyId', n: { $sum: 1 } } },
      ]),
    ]);
    const ownerMap = new Map(owners.map((o) => [String(o._id), o]));
    const reportMap = new Map(reports.map((r) => [String(r._id), r.n]));
    const items: AdminListing[] = docs.map((d) => {
      const o = ownerMap.get(String(d.ownerId));
      return {
        ...toCard(d),
        owner: { id: String(d.ownerId), name: o?.name ?? 'Unknown', email: o?.email ?? '' },
        rejectionReason: (d as { rejectionReason?: string | null }).rejectionReason ?? null,
        openReports: reportMap.get(String(d._id)) ?? 0,
        updatedAt: (d.updatedAt ?? new Date()).toISOString(),
      };
    });
    res.json({ items });
  }),
);

adminRouter.get(
  '/reports',
  asyncHandler(async (req, res) => {
    const status = String(req.query.status ?? 'open');
    const filter: Record<string, unknown> = (REPORT_STATUSES as readonly string[]).includes(status)
      ? { status }
      : {};
    const list = await Report.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('propertyId', 'title')
      .populate('reporterId', 'name')
      .lean<
        {
          _id: Types.ObjectId;
          propertyId: { _id: Types.ObjectId; title: string } | null;
          reporterId: { _id: Types.ObjectId; name: string } | null;
          reason: string;
          status: ReportItem['status'];
          createdAt: Date;
        }[]
      >();
    const items: ReportItem[] = list.map((r) => ({
      id: String(r._id),
      property: {
        id: String(r.propertyId?._id ?? ''),
        title: r.propertyId?.title ?? 'Deleted listing',
      },
      reporter: { id: String(r.reporterId?._id ?? ''), name: r.reporterId?.name ?? 'Deleted user' },
      reason: r.reason,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
    }));
    res.json({ items });
  }),
);

adminRouter.patch(
  '/reports/:id',
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    assertId(id, 'Report');
    const { status } = parse(reportUpdateSchema, req.body);
    const r = await Report.findByIdAndUpdate(id, { status }, { returnDocument: 'after' });
    if (!r) throw notFound('Report');
    res.json({ id, status: r.status });
  }),
);

adminRouter.get(
  '/reviews',
  asyncHandler(async (req, res) => {
    const status = String(req.query.status ?? '');
    const filter: Record<string, unknown> = (REVIEW_STATUSES as readonly string[]).includes(status)
      ? { status }
      : {};
    const list = await Review.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('tenantId', 'name')
      .populate('propertyId', 'title')
      .lean();
    res.json({
      items: list.map((r) => {
        const prop = r.propertyId as unknown as { _id: Types.ObjectId; title: string } | null;
        return {
          ...toReviewView(
            { ...r, propertyId: prop?._id ?? (r.propertyId as Types.ObjectId) } as never,
            true,
          ),
          property: { id: String(prop?._id ?? ''), title: prop?.title ?? 'Deleted listing' },
        };
      }),
    });
  }),
);

adminRouter.patch(
  '/reviews/:id',
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    assertId(id, 'Review');
    const { status } = parse(reviewModerateSchema, req.body);
    const r = await Review.findByIdAndUpdate(id, { status }, { returnDocument: 'after' });
    if (!r) throw notFound('Review');
    await recalcRating(r.propertyId);
    res.json({ id, status: r.status });
  }),
);

adminRouter.get(
  '/contact',
  asyncHandler(async (req, res) => {
    const filter = req.query.handled === 'false' ? { handled: false } : {};
    const list = await ContactMessage.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    const items: ContactMessageItem[] = list.map((m) => ({
      id: String(m._id),
      name: m.name,
      email: m.email,
      mobile: m.mobile ?? undefined,
      city: m.city ?? undefined,
      message: m.message,
      handled: Boolean(m.handled),
      createdAt: (m.createdAt as Date).toISOString(),
    }));
    res.json({ items });
  }),
);

adminRouter.patch(
  '/contact/:id',
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    assertId(id, 'Message');
    const handled = (req.body as { handled?: unknown }).handled;
    if (typeof handled !== 'boolean') throw new HttpError(422, '"handled" must be true or false');
    const m = await ContactMessage.findByIdAndUpdate(id, { handled }, { returnDocument: 'after' });
    if (!m) throw notFound('Message');
    res.json({ id, handled: m.handled });
  }),
);

adminRouter.get(
  '/users',
  asyncHandler(async (req, res) => {
    const filter: Record<string, unknown> = {};
    const role = String(req.query.role ?? '');
    if ((ROLES as readonly string[]).includes(role)) filter.role = role;
    const q = String(req.query.q ?? '')
      .trim()
      .slice(0, 60);
    if (q)
      filter.$or = [
        { name: { $regex: escapeRegex(q), $options: 'i' } },
        { email: { $regex: escapeRegex(q), $options: 'i' } },
      ];
    const list = await User.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .select('name email role emailVerified createdAt')
      .lean();
    res.json({
      items: list.map((u) => ({
        id: String(u._id),
        name: u.name,
        email: u.email,
        role: u.role,
        emailVerified: u.emailVerified,
        createdAt: (u.createdAt as Date).toISOString(),
      })),
    });
  }),
);
