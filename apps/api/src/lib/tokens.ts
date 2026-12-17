import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { CookieOptions } from 'express';
import type { Role } from '@nestville/shared';
import { env, isProd } from '../config/env.js';

export const ACCESS_TOKEN_TTL = '15m';
export const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const REFRESH_COOKIE = 'nv_rt';
export const MAX_SESSIONS = 5;
/** Shared demo accounts are signed in on many browsers at once; keep more sessions for them. */
export const DEMO_MAX_SESSIONS = 100;

interface AccessPayload {
  sub: string;
  role: Role;
}

export function signAccessToken(userId: string, role: Role): string {
  return jwt.sign({ role } satisfies Omit<AccessPayload, 'sub'>, env.JWT_SECRET, {
    subject: userId,
    expiresIn: ACCESS_TOKEN_TTL,
    issuer: 'nestville',
  });
}

export function verifyAccessToken(token: string): AccessPayload | null {
  try {
    const p = jwt.verify(token, env.JWT_SECRET, { issuer: 'nestville' });
    if (typeof p === 'string' || !p.sub || !p.role) return null;
    return { sub: p.sub, role: p.role as Role };
  } catch {
    return null;
  }
}

export const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

/** Opaque random token for refresh, email verification and password reset links. */
export const randomToken = () => randomBytes(32).toString('base64url');

/**
 * Refresh token sent to the browser: "<userId>.<random>". Only an HMAC-style hash (sha256 with the
 * refresh secret) is stored, so a database leak does not leak usable tokens.
 */
export function newRefreshToken(userId: string) {
  const secret = randomToken();
  const token = `${userId}.${secret}`;
  return {
    token,
    hash: hashRefreshToken(token),
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
  };
}

export const hashRefreshToken = (token: string) => sha256(`${env.JWT_REFRESH_SECRET}:${token}`);

export function parseRefreshToken(token: unknown): { userId: string; token: string } | null {
  if (typeof token !== 'string') return null;
  const [userId, secret] = token.split('.');
  if (!userId || !secret || !/^[a-f\d]{24}$/i.test(userId)) return null;
  return { userId, token };
}

/** httpOnly + SameSite=Lax, scoped to the auth routes, Secure in production. */
export const refreshCookieOptions = (): CookieOptions => ({
  httpOnly: true,
  secure: isProd,
  sameSite: 'lax',
  path: '/api/v1/auth',
  maxAge: REFRESH_TOKEN_TTL_MS,
});
