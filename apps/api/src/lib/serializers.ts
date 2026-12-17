import type { PublicUser } from '@nestville/shared';
import type { UserDoc } from '../models/User.js';

export function toPublicUser(u: UserDoc): PublicUser {
  const tp = u.tenantProfile;
  return {
    id: String(u._id),
    name: u.name,
    email: u.email,
    phone: u.phone ?? null,
    role: u.role,
    emailVerified: u.emailVerified,
    isDemo: Boolean(u.isDemo),
    tenantProfile: tp
      ? {
          occupation: tp.occupation,
          gender: tp.gender ?? undefined,
          institutionId: tp.institutionId ? String(tp.institutionId) : undefined,
          organisationName: tp.organisationName ?? undefined,
          budgetMax: tp.budgetMax ?? undefined,
        }
      : null,
    savedProperties: (u.savedProperties ?? []).map(String),
    createdAt: (u.get('createdAt') as Date).toISOString(),
  };
}
