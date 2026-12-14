import { Router } from 'express';
import { updateMeSchema } from '@nestville/shared';
import { User } from '../models/User.js';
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
