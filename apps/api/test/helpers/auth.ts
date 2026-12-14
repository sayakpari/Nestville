import type request from 'supertest';
import bcrypt from 'bcrypt';
import type { Express } from 'express';
import type { Role } from '@nestville/shared';
import { User } from '../../src/models/User.js';
import { signAccessToken } from '../../src/lib/tokens.js';

let n = 0;

/** Creates a user directly (cost 4 for speed) and returns it with a valid access token. */
export async function createUser(role: Role = 'tenant', overrides: Record<string, unknown> = {}) {
  n += 1;
  const user = new User({
    name: overrides.name ?? `${role} ${n}`,
    email: overrides.email ?? `${role}${n}@test.dev`,
    role,
    passwordHash: await bcrypt.hash('secret123', 4),
    emailVerified: true,
    tenantProfile: role === 'tenant' ? { occupation: 'student', gender: 'female' } : null,
    ...overrides,
  });
  await user.save();
  const token = signAccessToken(String(user._id), role);
  return { user, token, id: String(user._id), auth: { Authorization: `Bearer ${token}` } };
}

export const getCookie = (res: request.Response, name: string) => {
  const raw = res.headers['set-cookie'] as unknown as string[] | undefined;
  return raw?.find((c) => c.startsWith(`${name}=`));
};

export type TestApp = Express;
