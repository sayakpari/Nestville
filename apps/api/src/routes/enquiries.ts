import { Router } from 'express';
import { Types } from 'mongoose';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import {
  ENQUIRY_STATUSES,
  enquiryCreateSchema,
  enquiryMessageSchema,
  type Enquiry as EnquiryView,
} from '@nestville/shared';
import { Enquiry, Property, User } from '../models/index.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { parse } from '../lib/validate.js';
import { HttpError, notFound } from '../lib/httpError.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { assertId } from '../services/propertyAccess.js';
import { sendMail } from '../lib/mail/mailer.js';
import { enquiryMail } from '../lib/mail/templates.js';
import { isTest } from '../config/env.js';

/** Limits message spam: 30 messages per user per 10 minutes. */
const messageLimiter = rateLimit({
  windowMs: 10 * 60_000,
  limit: isTest ? 1000 : 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  // Signed-in users are limited per account; anyone else per IP (IPv6 grouped by /56 subnet).
  keyGenerator: (req) => req.user?.id ?? ipKeyGenerator(req.ip ?? 'anon'),
  handler: (_req, _res, next) =>
    next(new HttpError(429, 'You are sending messages too quickly. Please wait a little.')),
});

interface Populated {
  _id: Types.ObjectId;
  propertyId: { _id: Types.ObjectId; title: string; address?: { locality?: string } } | null;
  tenantId: { _id: Types.ObjectId; name: string } | null;
  ownerId: { _id: Types.ObjectId; name: string } | null;
  status: EnquiryView['status'];
  messages: { from: Types.ObjectId; text: string; at: Date }[];
  updatedAt: Date;
}

async function loadView(id: string): Promise<EnquiryView | null> {
  const e = (await Enquiry.findById(id)
    .populate('propertyId', 'title address.locality')
    .populate('tenantId', 'name')
    .populate('ownerId', 'name')
    .lean()) as unknown as Populated | null;
  return e ? toView(e) : null;
}

function toView(e: Populated): EnquiryView {
  const tenantId = String(e.tenantId?._id ?? '');
  return {
    id: String(e._id),
    property: {
      id: String(e.propertyId?._id ?? ''),
      title: e.propertyId?.title ?? 'Removed listing',
      locality: e.propertyId?.address?.locality ?? '',
    },
    tenant: { id: tenantId, name: e.tenantId?.name ?? 'Tenant' },
    owner: { id: String(e.ownerId?._id ?? ''), name: e.ownerId?.name ?? 'Owner' },
    status: e.status,
    messages: e.messages.map((m) => ({
      from: String(m.from),
      fromRole: String(m.from) === tenantId ? 'tenant' : 'owner',
      text: m.text,
      at: new Date(m.at).toISOString(),
    })),
    updatedAt: new Date(e.updatedAt).toISOString(),
  };
}

async function notify(enquiryId: string, fromUserId: string, text: string) {
  const e = await Enquiry.findById(enquiryId).lean();
  if (!e) return;
  const toId = String(e.tenantId) === fromUserId ? e.ownerId : e.tenantId;
  const [to, from, p] = await Promise.all([
    User.findById(toId).select('name email').lean(),
    User.findById(fromUserId).select('name role').lean(),
    Property.findById(e.propertyId).select('title').lean(),
  ]);
  if (!to || !from || !p) return;
  const path =
    from.role === 'tenant'
      ? `/owner?tab=enquiries&enquiry=${enquiryId}`
      : `/me?tab=enquiries&enquiry=${enquiryId}`;
  await sendMail(enquiryMail(to.email, to.name, from.name, p.title, text.slice(0, 500), path));
}

/** POST /properties/:id/enquiries: tenants ask an owner about a listing (one thread per listing). */
export const propertyEnquiriesRouter = Router({ mergeParams: true });

propertyEnquiriesRouter.post(
  '/',
  requireRole('tenant'),
  messageLimiter,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    assertId(id);
    const { text } = parse(enquiryCreateSchema, req.body);
    const p = await Property.findById(id).select('status ownerId').lean();
    if (!p || p.status !== 'live') throw notFound('Property');
    const message = { from: new Types.ObjectId(req.user!.id), text, at: new Date() };
    let e = await Enquiry.findOne({ propertyId: id, tenantId: req.user!.id });
    const created = !e;
    if (e) {
      e.messages.push(message);
      e.status = 'open';
      await e.save();
    } else {
      e = await Enquiry.create({
        propertyId: id,
        tenantId: req.user!.id,
        ownerId: p.ownerId,
        messages: [message],
      });
    }
    void notify(String(e._id), req.user!.id, text);
    res.status(created ? 201 : 200).json(await loadView(String(e._id)));
  }),
);

export const enquiriesRouter = Router();
enquiriesRouter.use(requireAuth);

/** The signed-in user's threads: tenants see what they sent, owners what they received, admins all. */
enquiriesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const { id, role } = req.user!;
    const filter: Record<string, unknown> =
      role === 'tenant' ? { tenantId: id } : role === 'owner' ? { ownerId: id } : {};
    const status = String(req.query.status ?? '');
    if ((ENQUIRY_STATUSES as readonly string[]).includes(status)) filter.status = status;
    const list = (await Enquiry.find(filter)
      .sort({ updatedAt: -1 })
      .limit(100)
      .populate('propertyId', 'title address.locality')
      .populate('tenantId', 'name')
      .populate('ownerId', 'name')
      .lean()) as unknown as Populated[];
    res.json({ items: list.map(toView) });
  }),
);

async function loadOwn(req: {
  params: Record<string, string>;
  user?: { id: string; role: string };
}) {
  const id = String(req.params.id);
  assertId(id, 'Enquiry');
  const e = await Enquiry.findById(id);
  if (!e) throw notFound('Enquiry');
  const { id: uid, role } = req.user!;
  const party = String(e.tenantId) === uid ? 'tenant' : String(e.ownerId) === uid ? 'owner' : null;
  if (!party && role !== 'admin') throw notFound('Enquiry');
  return { e, party };
}

enquiriesRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { e } = await loadOwn(req);
    res.json(await loadView(String(e._id)));
  }),
);

enquiriesRouter.post(
  '/:id/messages',
  messageLimiter,
  asyncHandler(async (req, res) => {
    const { e, party } = await loadOwn(req);
    if (!party) throw new HttpError(403, 'Only the tenant and the owner can write in this thread');
    const { text } = parse(enquiryMessageSchema, req.body);
    e.messages.push({ from: new Types.ObjectId(req.user!.id), text, at: new Date() });
    e.status = party === 'owner' ? 'replied' : 'open';
    await e.save();
    void notify(String(e._id), req.user!.id, text);
    res.status(201).json(await loadView(String(e._id)));
  }),
);

enquiriesRouter.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const { e, party } = await loadOwn(req);
    if (!party) throw new HttpError(403, 'Only the tenant and the owner can close this thread');
    const status = (req.body as { status?: string }).status;
    if (status !== 'closed' && status !== 'open')
      throw new HttpError(422, 'Status must be "closed" or "open"');
    e.status = status;
    await e.save();
    res.json(await loadView(String(e._id)));
  }),
);
