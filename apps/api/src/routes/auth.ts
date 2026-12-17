import { Router, type Response } from 'express';
import bcrypt from 'bcrypt';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  type AuthResponse,
} from '@nestville/shared';
import { User, type UserDoc } from '../models/User.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { HttpError } from '../lib/httpError.js';
import { parse } from '../lib/validate.js';
import { toPublicUser } from '../lib/serializers.js';
import {
  DEMO_MAX_SESSIONS,
  MAX_SESSIONS,
  REFRESH_COOKIE,
  hashRefreshToken,
  newRefreshToken,
  parseRefreshToken,
  randomToken,
  refreshCookieOptions,
  sha256,
  signAccessToken,
} from '../lib/tokens.js';
import { sendMail } from '../lib/mail/mailer.js';
import { resetPasswordMail, verifyEmailMail } from '../lib/mail/templates.js';
import { authLimiter } from '../middleware/rateLimit.js';

export const BCRYPT_COST = 12;
const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
const RESET_TTL_MS = 30 * 60 * 1000;

export const authRouter = Router();

// Compared against when the email is unknown, so both paths take the same time.
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= bcrypt.hash('not-a-real-password', BCRYPT_COST));

/**
 * Issues an access token + a new refresh-token session (cookie), keeping at most 5 sessions
 * (100 for the shared demo accounts, so one visitor signing in doesn't sign out the others).
 */
async function issueSession(
  user: UserDoc,
  res: Response,
  replaceHash?: string,
): Promise<AuthResponse> {
  const { token, hash, expiresAt } = newRefreshToken(String(user._id));
  const now = Date.now();
  const sessions = (user.refreshTokens ?? [])
    .filter((s) => s.hash !== replaceHash && s.expiresAt.getTime() > now)
    .slice(-((user.isDemo ? DEMO_MAX_SESSIONS : MAX_SESSIONS) - 1));
  user.set('refreshTokens', [...sessions, { hash, expiresAt }]);
  await user.save();
  res.cookie(REFRESH_COOKIE, token, refreshCookieOptions());
  return { user: toPublicUser(user), accessToken: signAccessToken(String(user._id), user.role) };
}

async function sendVerification(user: UserDoc) {
  const token = randomToken();
  user.set({ verifyTokenHash: sha256(token), verifyExpires: new Date(Date.now() + VERIFY_TTL_MS) });
  await user.save();
  await sendMail(verifyEmailMail(user.email, user.name, token));
}

authRouter.post(
  '/register',
  authLimiter,
  asyncHandler(async (req, res) => {
    const input = parse(registerSchema, req.body);
    if (await User.exists({ email: input.email })) {
      throw new HttpError(409, 'An account with this email already exists', 'EMAIL_TAKEN', [
        { path: 'email', message: 'An account with this email already exists' },
      ]);
    }
    const user = new User({
      name: input.name,
      email: input.email,
      phone: input.phone ?? null,
      role: input.role,
      passwordHash: await bcrypt.hash(input.password, BCRYPT_COST),
      tenantProfile:
        input.role === 'tenant' ? (input.tenantProfile ?? { occupation: 'student' }) : null,
    });
    await user.save();
    await sendVerification(user);
    res.status(201).json(await issueSession(user, res));
  }),
);

authRouter.post(
  '/login',
  authLimiter,
  asyncHandler(async (req, res) => {
    const { email, password } = parse(loginSchema, req.body);
    const user = await User.findOne({ email }).select('+passwordHash +refreshTokens');
    // Same message (and a bcrypt compare either way) so emails can't be probed.
    const ok = await bcrypt.compare(password, user?.passwordHash ?? (await getDummyHash()));
    if (!user || !ok)
      throw new HttpError(401, 'Incorrect email or password', 'INVALID_CREDENTIALS');
    res.json(await issueSession(user, res));
  }),
);

authRouter.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const raw = req.cookies?.[REFRESH_COOKIE];
    // No cookie = a visitor who isn't signed in: not an error (keeps the browser console clean).
    if (raw === undefined) return void res.status(204).end();
    const parsed = parseRefreshToken(raw);
    if (!parsed) throw new HttpError(401, 'Not signed in', 'NO_SESSION');
    const user = await User.findById(parsed.userId).select('+refreshTokens');
    const hash = hashRefreshToken(parsed.token);
    const session = user?.refreshTokens?.find((s) => s.hash === hash);
    if (!user || !session || session.expiresAt.getTime() < Date.now()) {
      if (user && !session) {
        // A well-formed but unknown token = possible reuse of a rotated token: end every session.
        user.set('refreshTokens', []);
        await user.save();
      }
      res.clearCookie(REFRESH_COOKIE, { ...refreshCookieOptions(), maxAge: undefined });
      throw new HttpError(401, 'Your session has expired. Please log in again.', 'SESSION_EXPIRED');
    }
    res.json(await issueSession(user, res, hash));
  }),
);

authRouter.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const parsed = parseRefreshToken(req.cookies?.[REFRESH_COOKIE]);
    if (parsed) {
      await User.updateOne(
        { _id: parsed.userId },
        { $pull: { refreshTokens: { hash: hashRefreshToken(parsed.token) } } },
      );
    }
    res.clearCookie(REFRESH_COOKIE, { ...refreshCookieOptions(), maxAge: undefined });
    res.status(204).end();
  }),
);

authRouter.post(
  '/forgot-password',
  authLimiter,
  asyncHandler(async (req, res) => {
    const { email } = parse(forgotPasswordSchema, req.body);
    const user = await User.findOne({ email });
    // Demo accounts share a public password that must not be changed.
    if (user && !user.isDemo) {
      const token = randomToken();
      user.set({
        resetTokenHash: sha256(token),
        resetExpires: new Date(Date.now() + RESET_TTL_MS),
      });
      await user.save();
      await sendMail(resetPasswordMail(user.email, user.name, token));
    }
    // Always the same answer, so the form can't be used to find out who has an account.
    res.json({ message: 'If an account exists for that email, we have sent a reset link.' });
  }),
);

authRouter.post(
  '/reset-password',
  authLimiter,
  asyncHandler(async (req, res) => {
    const { token, password } = parse(resetPasswordSchema, req.body);
    const user = await User.findOne({
      resetTokenHash: sha256(token),
      resetExpires: { $gt: new Date() },
    }).select('+resetTokenHash');
    if (!user || user.isDemo)
      throw new HttpError(400, 'This reset link is invalid or has expired', 'INVALID_TOKEN');
    user.set({
      passwordHash: await bcrypt.hash(password, BCRYPT_COST),
      resetTokenHash: undefined,
      resetExpires: undefined,
      refreshTokens: [], // log out everywhere
      emailVerified: true, // they proved they own the inbox
    });
    await user.save();
    res.json({ message: 'Password updated. You can now log in.' });
  }),
);

authRouter.get(
  '/verify-email',
  asyncHandler(async (req, res) => {
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const user = token
      ? await User.findOne({ verifyTokenHash: sha256(token), verifyExpires: { $gt: new Date() } })
      : null;
    if (!user)
      throw new HttpError(400, 'This verification link is invalid or has expired', 'INVALID_TOKEN');
    user.set({ emailVerified: true, verifyTokenHash: undefined, verifyExpires: undefined });
    await user.save();
    res.json({ message: 'Email verified', user: toPublicUser(user) });
  }),
);

authRouter.post(
  '/resend-verification',
  authLimiter,
  asyncHandler(async (req, res) => {
    if (!req.user) throw new HttpError(401, 'Please log in to continue');
    const user = await User.findById(req.user.id);
    if (user && !user.emailVerified) await sendVerification(user);
    res.json({ message: 'Verification email sent' });
  }),
);
