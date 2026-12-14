import { Router } from 'express';
import { updateMeSchema } from '@nestville/shared';
import { User } from '../models/User.js';
import { Property } from '../models/Property.js';
import { assertId } from '../services/propertyAccess.js';
import { toCard, type PropertyRecord } from '../services/propertyView.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { notFound } from '../lib/httpError.js';
import { parse } from '../lib/validate.js';
import { toPublicUser } from '../lib/serializers.js';
import { requireAuth } from '../middleware/auth.js';

export const meRouter = Router();
meRouter.use(requireAuth);

meRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user!.id);
    if (!user) throw notFound('User');
    res.json({ user: toPublicUser(user) });
  }),
);

meRouter.patch(
  '/',
  asyncHandler(async (req, res) => {
    const input = parse(updateMeSchema, req.body);
    const user = await User.findById(req.user!.id);
    if (!user) throw notFound('User');
    if (input.name !== undefined) user.name = input.name;
    if (input.phone !== undefined) user.phone = input.phone;
    if (input.tenantProfile && user.role === 'tenant')
      user.set('tenantProfile', input.tenantProfile);
    await user.save();
    res.json({ user: toPublicUser(user) });
  }),
);

/** GET /me/saved – saved properties that are still live, newest save first. */
meRouter.get(
  '/saved',
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user!.id).select('savedProperties').lean();
    const ids = [...(user?.savedProperties ?? [])].reverse();
    const docs = await Property.find({ _id: { $in: ids }, status: 'live' }).lean<
      PropertyRecord[]
    >();
    const byId = new Map(docs.map((d) => [String(d._id), d]));
    res.json({
      items: ids
        .map((id) => byId.get(String(id)))
        .filter(Boolean)
        .map((d) => toCard(d!)),
    });
  }),
);

meRouter.post(
  '/saved/:propertyId',
  asyncHandler(async (req, res) => {
    const id = String(req.params.propertyId);
    assertId(id);
    if (!(await Property.exists({ _id: id, status: 'live' }))) throw notFound('Property');
    const user = await User.findByIdAndUpdate(
      req.user!.id,
      { $addToSet: { savedProperties: id } },
      { returnDocument: 'after' },
    );
    res.json({ savedProperties: (user?.savedProperties ?? []).map(String) });
  }),
);

meRouter.delete(
  '/saved/:propertyId',
  asyncHandler(async (req, res) => {
    const id = String(req.params.propertyId);
    assertId(id);
    const user = await User.findByIdAndUpdate(
      req.user!.id,
      { $pull: { savedProperties: id } },
      { returnDocument: 'after' },
    );
    res.json({ savedProperties: (user?.savedProperties ?? []).map(String) });
  }),
);
