import { sendMail } from '../lib/mail/mailer.js';
import { listingStatusMail } from '../lib/mail/templates.js';
import { Router } from 'express';
import { isValidObjectId } from 'mongoose';
import {
  DEMO_OWNER_MAX_LISTINGS,
  MAX_MEDIA_PER_PROPERTY,
  haversineKm,
  mediaUploadFieldsSchema,
  propertyDraftSchema,
  searchQuerySchema,
  statusActionSchema,
  type PropertyDraftInput,
} from '@nestville/shared';
import { Property, type PropertyDoc } from '../models/Property.js';
import { User } from '../models/User.js';
import { Institution } from '../models/Institution.js';
import { Enquiry } from '../models/Enquiry.js';
import { Agreement } from '../models/Agreement.js';
import { Review } from '../models/Review.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { HttpError, notFound } from '../lib/httpError.js';
import { parse } from '../lib/validate.js';
import { getStorage } from '../lib/storage.js';
import { processImage } from '../lib/images.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { singleImage } from '../middleware/upload.js';
import { searchProperties } from '../services/search.js';
import { lngLat, toCard, toDetail, type PropertyRecord } from '../services/propertyView.js';
import { assertId, loadOwnedProperty } from '../services/propertyAccess.js';
import { applyStatusAction, assertPublishable } from '../services/propertyStatus.js';

export const propertiesRouter = Router();

/** GET /properties – search (see services/search.ts). */
propertiesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const q = parse(searchQuerySchema, req.query);
    const started = Date.now();
    const result = await searchProperties(q);
    res.setHeader('Server-Timing', `search;dur=${Date.now() - started}`);
    res.json(result);
  }),
);

/** GET /properties/:id – detail with address privacy; counts a view for visitors. */
propertiesRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    assertId(id);
    const p = await Property.findById(id).lean<PropertyRecord>();
    if (!p) throw notFound('Property');
    const user = req.user;
    const isOwner = !!user && String(p.ownerId) === user.id;
    const isAdmin = user?.role === 'admin';
    if (p.status !== 'live' && !isOwner && !isAdmin) throw notFound('Property');

    if (!isOwner && !isAdmin) await Property.updateOne({ _id: id }, { $inc: { views: 1 } });

    const [owner, me, enquiry, agreement, review] = await Promise.all([
      User.findById(p.ownerId).select('name phone').lean(),
      user ? User.findById(user.id).select('savedProperties').lean() : null,
      user?.role === 'tenant' ? Enquiry.exists({ propertyId: id, tenantId: user.id }) : null,
      user?.role === 'tenant'
        ? Agreement.findOne({
            propertyId: id,
            tenantId: user.id,
            status: { $in: ['requested', 'approved', 'signed'] },
          })
            .sort({ createdAt: -1 })
            .select('status')
            .lean()
        : null,
      user?.role === 'tenant' ? Review.exists({ propertyId: id, tenantId: user.id }) : null,
    ]);

    // Distance from the college asked for (?near=) or the listing's nearest college.
    const nearId =
      typeof req.query.near === 'string' && isValidObjectId(req.query.near)
        ? req.query.near
        : p.nearestInstitutionId;
    let distanceKm: number | null = null;
    const pin = lngLat(p);
    if (nearId && pin) {
      const inst = await Institution.findById(nearId).lean();
      if (inst) {
        const [lng, lat] = (inst.location?.coordinates ?? [0, 0]) as [number, number];
        distanceKm = haversineKm(pin, { lat, lng });
      }
    }

    const hasEnquiry = Boolean(enquiry);
    const detail = toDetail(
      p,
      {
        isOwner,
        isAdmin,
        saved: Boolean(me?.savedProperties?.some((s) => String(s) === id)),
        hasEnquiry,
        agreementId: agreement ? String(agreement._id) : null,
        agreementStatus: agreement?.status ?? null,
        canReview: agreement?.status === 'signed' && !review,
      },
      {
        id: String(p.ownerId),
        name: owner?.name ?? 'Owner',
        // Owner phone stays hidden until the tenant has sent an enquiry (anti-scraping).
        phone: isOwner || isAdmin || hasEnquiry ? (owner?.phone ?? null) : null,
      },
      distanceKm,
    );
    if (!isOwner && !isAdmin) detail.views += 1;
    res.json(detail);
  }),
);

/** Applies a draft/PATCH body onto the document, merging nested sections. */
function applyDraft(p: PropertyDoc, input: PropertyDraftInput) {
  const { location, address, basics, rules, security, utilities, food, ...flat } = input;
  for (const [k, v] of Object.entries(flat)) if (v !== undefined) p.set(k, v);
  const nested = { address, basics, rules, security, utilities, food };
  for (const [section, value] of Object.entries(nested)) {
    if (!value) continue;
    for (const [k, v] of Object.entries(value)) if (v !== undefined) p.set(`${section}.${k}`, v);
  }
  if (location) p.set('location', { type: 'Point', coordinates: [location.lng, location.lat] });
}

propertiesRouter.post(
  '/',
  requireRole('owner'),
  asyncHandler(async (req, res) => {
    const input = parse(propertyDraftSchema, req.body);
    // The shared demo owner's listings go live without review (see PATCH /:id/status), so they
    // are labelled as samples, capped, and wiped by `npm run demo:reset`.
    const isDemo = Boolean(await User.exists({ _id: req.user!.id, isDemo: true }));
    if (
      isDemo &&
      (await Property.countDocuments({ ownerId: req.user!.id })) >= DEMO_OWNER_MAX_LISTINGS
    ) {
      throw new HttpError(
        409,
        `The demo account can have at most ${DEMO_OWNER_MAX_LISTINGS} listings. Delete one first, or sign up as an owner.`,
        'DEMO_LIMIT',
      );
    }
    const p = new Property({ ownerId: req.user!.id, status: 'draft', isSample: isDemo });
    applyDraft(p, input);
    await p.save();
    res.status(201).json(toCard(p.toObject() as PropertyRecord));
  }),
);

propertiesRouter.patch(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const p = await loadOwnedProperty(req);
    const input = parse(propertyDraftSchema, req.body);
    applyDraft(p, input);
    // A live listing must stay complete.
    if (p.status === 'live' || p.status === 'pending') assertPublishable(p);
    await p.save();
    res.json({ id: String(p._id), status: p.status, updatedAt: p.get('updatedAt') });
  }),
);

propertiesRouter.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const p = await loadOwnedProperty(req, { allowAdmin: true });
    if (await Agreement.exists({ propertyId: p._id, status: { $in: ['approved', 'signed'] } })) {
      throw new HttpError(
        409,
        'This property has active agreements. Pause it instead of deleting.',
        'HAS_AGREEMENTS',
      );
    }
    const storage = getStorage();
    await Promise.all([...p.photos, ...p.tour360].map((m) => storage.remove(m.key)));
    await Promise.all([
      Enquiry.deleteMany({ propertyId: p._id }),
      Agreement.deleteMany({ propertyId: p._id }),
      Review.deleteMany({ propertyId: p._id }),
      User.updateMany({ savedProperties: p._id }, { $pull: { savedProperties: p._id } }),
    ]);
    await p.deleteOne();
    res.status(204).end();
  }),
);

/** POST /properties/:id/media – multipart "file" (+ kind=photo|tour360, roomLabel). */
propertiesRouter.post(
  '/:id/media',
  requireAuth,
  singleImage,
  asyncHandler(async (req, res) => {
    const p = await loadOwnedProperty(req);
    if (!req.file) throw new HttpError(422, 'Choose an image to upload', 'NO_FILE');
    const { kind, roomLabel } = parse(mediaUploadFieldsSchema, req.body);
    if (p.photos.length + p.tour360.length >= MAX_MEDIA_PER_PROPERTY) {
      throw new HttpError(
        422,
        `A listing can have at most ${MAX_MEDIA_PER_PROPERTY} images`,
        'TOO_MANY_FILES',
      );
    }
    const img = await processImage(req.file.buffer, kind);
    const stored = await getStorage().put(img.data, {
      contentType: img.contentType,
      folder: `properties/${String(p._id)}`,
    });
    if (kind === 'tour360') p.tour360.push({ ...stored, roomLabel: roomLabel ?? 'Room' });
    else p.photos.push(stored);
    await p.save();
    res.status(201).json({ kind, ...stored, roomLabel, photos: p.photos, tour360: p.tour360 });
  }),
);

/** PUT /properties/:id/media/order – reorder photos (drag to reorder in the wizard). */
propertiesRouter.put(
  '/:id/media/order',
  requireAuth,
  asyncHandler(async (req, res) => {
    const p = await loadOwnedProperty(req);
    const keys: unknown = req.body?.keys;
    if (
      !Array.isArray(keys) ||
      keys.length !== p.photos.length ||
      !keys.every((k) => p.photos.some((m) => m.key === k))
    ) {
      throw new HttpError(422, 'Send every photo key exactly once', 'BAD_ORDER');
    }
    const byKey = new Map(p.photos.map((m) => [m.key, m.toObject()]));
    p.set(
      'photos',
      keys.map((k) => byKey.get(String(k))),
    );
    await p.save();
    res.json({ photos: p.photos });
  }),
);

propertiesRouter.delete(
  '/:id/media/:key',
  requireAuth,
  asyncHandler(async (req, res) => {
    const p = await loadOwnedProperty(req);
    const key = String(req.params.key);
    const inPhotos = p.photos.some((m) => m.key === key);
    const inTour = p.tour360.some((m) => m.key === key);
    if (!inPhotos && !inTour) throw notFound('Image');
    p.set(
      'photos',
      p.photos.filter((m) => m.key !== key),
    );
    p.set(
      'tour360',
      p.tour360.filter((m) => m.key !== key),
    );
    if (p.status === 'live') assertPublishable(p);
    await p.save();
    await getStorage().remove(key);
    res.json({ photos: p.photos, tour360: p.tour360 });
  }),
);

propertiesRouter.patch(
  '/:id/status',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { action, reason } = parse(statusActionSchema, req.body);
    const isAdmin = req.user!.role === 'admin';
    const p = await loadOwnedProperty(req, { allowAdmin: true });
    const isOwner = String(p.ownerId) === req.user!.id && !isAdmin;
    const autoApprove =
      isOwner &&
      action === 'submit' &&
      Boolean(await User.exists({ _id: req.user!.id, isDemo: true }));
    applyStatusAction(p, action, { role: req.user!.role, isOwner, autoApprove }, reason);
    await p.save();
    if (isAdmin && (action === 'approve' || action === 'reject')) {
      const owner = await User.findById(p.ownerId).select('name email').lean();
      if (owner) {
        void sendMail(
          listingStatusMail(
            owner.email,
            owner.name,
            p.title,
            action === 'approve',
            p.rejectionReason ?? undefined,
          ),
        );
      }
    }
    res.json(toCard(p.toObject() as PropertyRecord));
  }),
);
