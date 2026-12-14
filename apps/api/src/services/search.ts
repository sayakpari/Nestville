import type { PipelineStage } from 'mongoose';
import { METERED_UNITS_PER_MONTH, type SearchQuery, type SearchResponse } from '@nestville/shared';
import { Property } from '../models/Property.js';
import { Institution } from '../models/Institution.js';
import { HttpError } from '../lib/httpError.js';
import { toCard, type PropertyRecord } from './propertyView.js';

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Same formula as costBreakdown() in @nestville/shared, as a MongoDB expression. */
export const estimatedMonthlyCostExpr = {
  $add: [
    { $ifNull: [{ $min: '$occupancy.rent' }, 0] },
    {
      $cond: [
        { $and: [{ $ne: [{ $ifNull: ['$food.type', 'none'] }, 'none'] }] },
        { $ifNull: ['$food.chargeMonthly', 0] },
        0,
      ],
    },
    {
      $cond: [
        { $eq: ['$utilities.electricity', 'metered'] },
        {
          $round: [
            { $multiply: [METERED_UNITS_PER_MONTH, { $ifNull: ['$utilities.ratePerUnit', 0] }] },
            0,
          ],
        },
        0,
      ],
    },
    { $cond: ['$utilities.inverterBackup', { $ifNull: ['$utilities.inverterCharge', 0] }, 0] },
    { $cond: ['$utilities.wifi', { $ifNull: ['$utilities.wifiCharge', 0] }, 0] },
    { $ifNull: ['$maintenanceMonthly', 0] },
  ],
};

/** Filters that apply in every search mode (inside $geoNear.query or a $match). */
function buildFilter(q: SearchQuery): Record<string, unknown> {
  const f: Record<string, unknown> = { status: 'live' };
  if (q.type) f.type = q.type;
  if (q.gender && q.gender !== 'any') f.gender = { $in: [q.gender, 'any'] };
  if (q.verifiedOnly) f.verified = true;

  // Sharing and rent range must hold for the same occupancy option.
  const occ: Record<string, unknown> = {};
  if (q.sharing) occ.sharing = q.sharing;
  if (q.minRent !== undefined || q.maxRent !== undefined) {
    occ.rent = {
      ...(q.minRent !== undefined ? { $gte: q.minRent } : {}),
      ...(q.maxRent !== undefined ? { $lte: q.maxRent } : {}),
    };
  }
  if (Object.keys(occ).length) f.occupancy = { $elemMatch: occ };

  if (q.food === 'veg') f['food.type'] = 'veg';
  else if (q.food === 'any-food') f['food.type'] = { $in: ['veg', 'both'] };

  if (q.amenities?.length) f.amenities = { $all: q.amenities };
  for (const s of q.security ?? []) f[`security.${s}`] = true;

  // No curfew (null) always passes; otherwise the gate must close at or after the time asked.
  if (q.closingAfter) {
    f.$or = [{ 'rules.closingTime': null }, { 'rules.closingTime': { $gte: q.closingAfter } }];
  }
  return f;
}

function sortStage(
  q: SearchQuery,
  mode: 'geo' | 'text' | 'plain',
): Record<string, 1 | -1 | { $meta: 'textScore' }> {
  switch (q.sort) {
    case 'cost':
      return { estimatedMonthlyCost: 1, _id: 1 };
    case 'rentAsc':
      return { minRent: 1, _id: 1 };
    case 'rentDesc':
      return { minRent: -1, _id: 1 };
    case 'rating':
      return { ratingAvg: -1, ratingCount: -1, _id: 1 };
    case 'newest':
      return { createdAt: -1, _id: 1 };
    case 'distance':
    default:
      if (mode === 'geo') return { distanceKm: 1, _id: 1 };
      if (mode === 'text') return { score: { $meta: 'textScore' }, _id: 1 };
      return { createdAt: -1, _id: 1 };
  }
}

export async function searchProperties(q: SearchQuery): Promise<SearchResponse> {
  let origin: SearchResponse['origin'] = null;
  if (q.near) {
    const inst = await Institution.findById(q.near).lean();
    if (!inst) throw new HttpError(404, 'College or office not found');
    const [lng, lat] = (inst.location?.coordinates ?? [0, 0]) as [number, number];
    origin = { lat, lng, label: inst.name };
  } else if (q.lat !== undefined && q.lng !== undefined) {
    origin = { lat: q.lat, lng: q.lng, label: 'Selected location' };
  }

  const filter = buildFilter(q);
  const pipeline: PipelineStage[] = [];
  let mode: 'geo' | 'text' | 'plain' = 'plain';

  if (origin) {
    mode = 'geo';
    if (q.q) {
      const rx = new RegExp(escapeRegex(q.q), 'i');
      filter.$and = [{ $or: [{ 'address.locality': rx }, { title: rx }] }];
    }
    pipeline.push({
      $geoNear: {
        near: { type: 'Point', coordinates: [origin.lng, origin.lat] },
        distanceField: 'distanceMeters',
        maxDistance: q.maxDistanceKm * 1000,
        spherical: true,
        query: filter,
      },
    });
    pipeline.push({ $addFields: { distanceKm: { $divide: ['$distanceMeters', 1000] } } });
  } else if (q.q) {
    mode = 'text';
    // Multi-word places ("Salt Lake", "College Street") are matched as a phrase.
    const search = /\s/.test(q.q) ? `"${q.q.replace(/"/g, '')}"` : q.q;
    pipeline.push({ $match: { $text: { $search: search }, ...filter } });
    pipeline.push({ $addFields: { score: { $meta: 'textScore' } } });
  } else {
    pipeline.push({ $match: filter });
  }

  pipeline.push({
    $addFields: {
      minRent: { $ifNull: [{ $min: '$occupancy.rent' }, 0] },
      estimatedMonthlyCost: estimatedMonthlyCostExpr,
    },
  });
  if (q.budgetMax !== undefined)
    pipeline.push({ $match: { estimatedMonthlyCost: { $lte: q.budgetMax } } });
  pipeline.push({ $sort: sortStage(q, mode) });
  pipeline.push({
    $facet: {
      items: [
        { $skip: (q.page - 1) * q.limit },
        { $limit: q.limit },
        {
          $project: {
            description: 0,
            rules: 0,
            basics: 0,
            highlights: 0,
            distanceMeters: 0,
            score: 0,
          },
        },
      ],
      total: [{ $count: 'n' }],
    },
  });

  const [result] = await Property.aggregate<{ items: PropertyRecord[]; total: { n: number }[] }>(
    pipeline,
  );
  const total = result?.total[0]?.n ?? 0;
  return {
    items: (result?.items ?? []).map(toCard),
    total,
    page: q.page,
    limit: q.limit,
    pages: Math.max(1, Math.ceil(total / q.limit)),
    origin,
  };
}
