import { Router } from 'express';
import { Types } from 'mongoose';
import type { OwnerListing, OwnerStats } from '@nestville/shared';
import { Property } from '../models/Property.js';
import { Enquiry } from '../models/Enquiry.js';
import { Agreement } from '../models/Agreement.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { requireRole } from '../middleware/auth.js';
import { toCard, type PropertyRecord } from '../services/propertyView.js';

export const ownerRouter = Router();
ownerRouter.use(requireRole('owner'));

async function countsByProperty(ownerId: string) {
  const oid = new Types.ObjectId(ownerId);
  const [enq, agr] = await Promise.all([
    Enquiry.aggregate<{ _id: Types.ObjectId; n: number }>([
      { $match: { ownerId: oid } },
      { $group: { _id: '$propertyId', n: { $sum: 1 } } },
    ]),
    Agreement.aggregate<{ _id: Types.ObjectId; n: number }>([
      { $match: { ownerId: oid, status: 'requested' } },
      { $group: { _id: '$propertyId', n: { $sum: 1 } } },
    ]),
  ]);
  return {
    enquiries: new Map(enq.map((e) => [String(e._id), e.n])),
    agreements: new Map(agr.map((e) => [String(e._id), e.n])),
  };
}

/** GET /owner/properties – all my listings (drafts included) with simple counts. */
ownerRouter.get(
  '/properties',
  asyncHandler(async (req, res) => {
    const [docs, counts] = await Promise.all([
      Property.find({ ownerId: req.user!.id }).sort({ updatedAt: -1 }).lean<PropertyRecord[]>(),
      countsByProperty(req.user!.id),
    ]);
    const items: OwnerListing[] = docs.map((p) => ({
      ...toCard(p),
      views: p.views ?? 0,
      enquiries: counts.enquiries.get(String(p._id)) ?? 0,
      agreementRequests: counts.agreements.get(String(p._id)) ?? 0,
      updatedAt: (p.updatedAt ?? new Date()).toISOString(),
      rejectionReason: p.status === 'rejected' ? (p.rejectionReason ?? null) : null,
      occupancy: (p.occupancy ?? []).map((o) => ({
        sharing: o.sharing,
        rent: o.rent,
        deposit: o.deposit ?? 0,
        bedsAvailable: o.bedsAvailable ?? 0,
      })),
    }));
    res.json({ items });
  }),
);

/** GET /owner/properties/:id/edit – full editable data for the wizard (exact address included). */
ownerRouter.get(
  '/properties/:id',
  asyncHandler(async (req, res) => {
    const p = await Property.findOne({
      _id: req.params.id,
      ownerId: req.user!.id,
    }).lean<PropertyRecord>();
    if (!p)
      return void res
        .status(404)
        .json({ error: { code: 'NOT_FOUND', message: 'Property not found' } });
    const c = p.location?.coordinates;
    res.json({
      ...p,
      id: String(p._id),
      location: c?.length === 2 ? { lng: c[0], lat: c[1] } : null,
    });
  }),
);

/** GET /owner/stats – views, enquiries and agreement requests per listing. */
ownerRouter.get(
  '/stats',
  asyncHandler(async (req, res) => {
    const [docs, counts] = await Promise.all([
      Property.find({ ownerId: req.user!.id }).select('title status views').lean(),
      countsByProperty(req.user!.id),
    ]);
    const listings = docs.map((p) => ({
      id: String(p._id),
      title: p.title || 'Untitled draft',
      status: p.status,
      views: p.views ?? 0,
      enquiries: counts.enquiries.get(String(p._id)) ?? 0,
      agreementRequests: counts.agreements.get(String(p._id)) ?? 0,
    }));
    const body: OwnerStats = {
      totals: {
        listings: listings.length,
        live: listings.filter((l) => l.status === 'live').length,
        views: listings.reduce((s, l) => s + l.views, 0),
        enquiries: listings.reduce((s, l) => s + l.enquiries, 0),
        agreementRequests: listings.reduce((s, l) => s + l.agreementRequests, 0),
      },
      listings,
    };
    res.json(body);
  }),
);
