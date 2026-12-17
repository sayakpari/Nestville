import { propertyPublishSchema, type StatusAction } from '@nestville/shared';
import type { PropertyDoc } from '../models/Property.js';
import { HttpError, forbidden } from '../lib/httpError.js';
import { env } from '../config/env.js';
import { lngLat } from './propertyView.js';

/** Throws 422 with the missing fields if the listing is not ready to publish. */
export function assertPublishable(p: PropertyDoc) {
  const plain = p.toObject({ depopulate: true }) as Record<string, unknown>;
  const result = propertyPublishSchema.safeParse({ ...plain, location: lngLat(p) ?? undefined });
  if (!result.success) {
    throw new HttpError(
      422,
      'Your listing is missing some details',
      'NOT_READY',
      result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    );
  }
}

const allowed: Record<StatusAction, { role: 'owner' | 'admin'; from: string[] }> = {
  submit: { role: 'owner', from: ['draft', 'rejected'] },
  pause: { role: 'owner', from: ['live'] },
  resume: { role: 'owner', from: ['paused'] },
  approve: { role: 'admin', from: ['pending', 'rejected'] },
  reject: { role: 'admin', from: ['pending', 'live'] },
  verify: { role: 'admin', from: ['draft', 'pending', 'live', 'paused', 'rejected'] },
  unverify: { role: 'admin', from: ['draft', 'pending', 'live', 'paused', 'rejected'] },
};

/** Applies a status action (state machine); the caller has already loaded + authorised. */
export function applyStatusAction(
  p: PropertyDoc,
  action: StatusAction,
  /** autoApprove: skip admin review on submit (AUTO_APPROVE, or the shared demo owner). */
  actor: { role: string; isOwner: boolean; autoApprove?: boolean },
  reason?: string,
) {
  const rule = allowed[action];
  if (rule.role === 'admin' ? actor.role !== 'admin' : !actor.isOwner) {
    throw forbidden(
      rule.role === 'admin' ? 'Only an admin can do this' : 'Only the owner can do this',
    );
  }
  if (!rule.from.includes(p.status)) {
    throw new HttpError(
      409,
      `Cannot ${action} a listing that is ${p.status}`,
      'INVALID_TRANSITION',
    );
  }
  switch (action) {
    case 'submit':
      assertPublishable(p);
      p.status = env.AUTO_APPROVE || actor.autoApprove ? 'live' : 'pending';
      p.rejectionReason = undefined;
      if (p.status === 'live') p.publishedAt = new Date();
      break;
    case 'pause':
      p.status = 'paused';
      break;
    case 'resume':
      assertPublishable(p);
      p.status = 'live';
      break;
    case 'approve':
      assertPublishable(p);
      p.status = 'live';
      p.rejectionReason = undefined;
      p.publishedAt ??= new Date();
      break;
    case 'reject':
      p.status = 'rejected';
      p.rejectionReason = reason ?? 'Please review your listing details';
      break;
    case 'verify':
      p.verified = true;
      break;
    case 'unverify':
      p.verified = false;
      break;
  }
}
