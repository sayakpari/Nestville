import { Router, type Request } from 'express';
import type { Types } from 'mongoose';
import {
  AGREEMENT_STATUSES,
  agreementApproveSchema,
  agreementRejectSchema,
  agreementRequestSchema,
  agreementSignSchema,
  type Agreement as AgreementView,
  type AgreementStatus,
} from '@nestville/shared';
import { Agreement, Property, User, type AgreementDoc } from '../models/index.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { parse } from '../lib/validate.js';
import { HttpError, notFound } from '../lib/httpError.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { assertId } from '../services/propertyAccess.js';
import { canonicalAgreement, generateTerms, signatureHash } from '../services/agreementTerms.js';
import {
  assertCan,
  canDo,
  sameName,
  statusAfterSign,
  type Party,
} from '../services/agreementFlow.js';
import { renderAgreementPdf } from '../services/agreementPdf.js';
import { sendMail } from '../lib/mail/mailer.js';
import { agreementMail } from '../lib/mail/templates.js';

interface PersonLean {
  _id: Types.ObjectId;
  name: string;
  email: string;
  phone?: string | null;
}

const partyOf = (a: { tenantId: unknown; ownerId: unknown }, userId: string): Party | null =>
  String(a.tenantId) === userId ? 'tenant' : String(a.ownerId) === userId ? 'owner' : null;

/** Contact details and the full address are shared only once the owner approves. */
async function toView(
  a: AgreementDoc,
  viewer: { id: string; role: string },
): Promise<AgreementView> {
  const [p, owner, tenant] = await Promise.all([
    Property.findById(a.propertyId).select('title address').lean(),
    User.findById(a.ownerId).select('name email phone').lean<PersonLean>(),
    User.findById(a.tenantId).select('name email phone').lean<PersonLean>(),
  ]);
  const status = a.status as AgreementStatus;
  const party = partyOf(a, viewer.id);
  const reveal = status === 'approved' || status === 'signed' || viewer.role === 'admin';
  const addr = p?.address;
  const fullAddress = addr
    ? [addr.line1, addr.street, addr.landmark, addr.locality, addr.city, addr.state, addr.pin]
        .filter(Boolean)
        .join(', ')
    : undefined;
  const person = (u: PersonLean | null, fallback: string) => ({
    id: String(u?._id ?? ''),
    name: u?.name ?? fallback,
    ...(reveal ? { email: u?.email, phone: u?.phone ?? null } : {}),
  });
  const sig = (s: AgreementDoc['tenantSignature']) =>
    s ? { name: s.name, at: s.at.toISOString(), hash: s.hash } : null;
  const signedByMe =
    party === 'tenant'
      ? Boolean(a.tenantSignature)
      : party === 'owner'
        ? Boolean(a.ownerSignature)
        : false;
  return {
    id: String(a._id),
    property: {
      id: String(a.propertyId),
      title: p?.title ?? 'Removed listing',
      locality: addr?.locality ?? '',
      city: addr?.city ?? '',
      ...(reveal && fullAddress ? { address: fullAddress } : {}),
    },
    owner: person(owner, 'Owner'),
    tenant: person(tenant, 'Tenant'),
    sharing: a.sharing,
    rent: a.rent,
    deposit: a.deposit,
    startDate: a.startDate.toISOString(),
    durationMonths: a.durationMonths,
    noticeDays: a.noticeDays ?? 30,
    terms: [...(a.terms ?? [])],
    status,
    tenantSignature: sig(a.tenantSignature),
    ownerSignature: sig(a.ownerSignature),
    rejectionReason: a.rejectionReason ?? undefined,
    cancelledBy: a.cancelledBy
      ? String(a.cancelledBy) === String(a.tenantId)
        ? 'tenant'
        : 'owner'
      : undefined,
    can: {
      approve: canDo('approve', status, party),
      reject: canDo('reject', status, party),
      sign: canDo('sign', status, party) && !signedByMe,
      cancel: canDo('cancel', status, party),
      downloadPdf: status === 'approved' || status === 'signed',
    },
    createdAt: (a.get('createdAt') as Date).toISOString(),
    updatedAt: (a.get('updatedAt') as Date).toISOString(),
  };
}

/** Emails the other party (or both) about a change. */
async function notify(
  a: AgreementDoc,
  to: 'tenant' | 'owner' | 'both',
  subject: string,
  body: string,
) {
  const ids = to === 'both' ? [a.tenantId, a.ownerId] : [to === 'tenant' ? a.tenantId : a.ownerId];
  const users = await User.find({ _id: { $in: ids } })
    .select('name email')
    .lean();
  await Promise.all(
    users.map((u) => sendMail(agreementMail(u.email, u.name, subject, body, String(a._id)))),
  );
}

/** POST /properties/:id/agreements: a tenant asks for a bed. */
export const propertyAgreementsRouter = Router({ mergeParams: true });

propertyAgreementsRouter.post(
  '/',
  requireRole('tenant'),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    assertId(id);
    const input = parse(agreementRequestSchema, req.body);
    const p = await Property.findById(id);
    if (!p || p.status !== 'live') throw notFound('Property');
    const option = p.occupancy.find((o) => o.sharing === input.sharing);
    if (!option)
      throw new HttpError(422, 'This place does not offer that sharing type', 'VALIDATION_ERROR', [
        { path: 'sharing', message: 'Choose a sharing type the place offers' },
      ]);
    if (option.bedsAvailable < 1)
      throw new HttpError(409, 'No beds are free for that sharing type right now', 'NO_BEDS');
    const open = await Agreement.exists({
      propertyId: id,
      tenantId: req.user!.id,
      status: { $in: ['requested', 'approved'] },
    });
    if (open)
      throw new HttpError(
        409,
        'You already have an open agreement request for this place',
        'DUPLICATE',
      );

    const base = {
      sharing: option.sharing,
      rent: option.rent,
      deposit: option.deposit ?? 0,
      noticeDays: 30,
      durationMonths: input.durationMonths,
    };
    const a = await Agreement.create({
      ...base,
      propertyId: p._id,
      ownerId: p.ownerId,
      tenantId: req.user!.id,
      startDate: input.startDate,
      terms: generateTerms(p, base),
    });
    const tenant = await User.findById(req.user!.id).select('name').lean();
    void notify(
      a,
      'owner',
      `${tenant?.name ?? 'A tenant'} asked for a bed at ${p.title}`,
      `${tenant?.name ?? 'A tenant'} would like a ${option.sharing}-sharing bed from ${input.startDate.toDateString()} for ${input.durationMonths} months. Please approve or decline the request.`,
    );
    res.status(201).json(await toView(a, req.user!));
  }),
);

export const agreementsRouter = Router();
agreementsRouter.use(requireAuth);

agreementsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const { id, role } = req.user!;
    const filter: Record<string, unknown> =
      role === 'tenant' ? { tenantId: id } : role === 'owner' ? { ownerId: id } : {};
    const status = String(req.query.status ?? '');
    if ((AGREEMENT_STATUSES as readonly string[]).includes(status)) filter.status = status;
    const list = await Agreement.find(filter).sort({ updatedAt: -1 }).limit(100);
    res.json({ items: await Promise.all(list.map((a) => toView(a, req.user!))) });
  }),
);

async function load(req: Request) {
  const id = String(req.params.id);
  assertId(id, 'Agreement');
  const a = await Agreement.findById(id);
  if (!a) throw notFound('Agreement');
  const party = partyOf(a, req.user!.id);
  if (!party && req.user!.role !== 'admin') throw notFound('Agreement');
  return { a, party };
}

agreementsRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { a } = await load(req);
    res.json(await toView(a, req.user!));
  }),
);

agreementsRouter.patch(
  '/:id/approve',
  asyncHandler(async (req, res) => {
    const { a, party } = await load(req);
    assertCan('approve', a.status as AgreementStatus, party);
    const input = parse(agreementApproveSchema, req.body ?? {});
    const p = await Property.findById(a.propertyId);
    if (!p) throw notFound('Property');
    const option = p.occupancy.find((o) => o.sharing === a.sharing);
    if (!option || option.bedsAvailable < 1) {
      throw new HttpError(
        409,
        'No beds are free for this sharing type. Update "Beds free" or decline the request.',
        'NO_BEDS',
      );
    }
    a.noticeDays = input.noticeDays ?? a.noticeDays ?? 30;
    a.terms = generateTerms(
      p,
      {
        sharing: a.sharing,
        rent: a.rent,
        deposit: a.deposit,
        noticeDays: a.noticeDays,
        durationMonths: a.durationMonths,
      },
      input.extraTerms,
    );
    a.status = 'approved';
    await a.save();
    void notify(
      a,
      'tenant',
      `Your request for ${p.title} was approved`,
      'The owner approved your request. You can now see the full address and contact details. Please read the terms and sign the agreement.',
    );
    res.json(await toView(a, req.user!));
  }),
);

agreementsRouter.patch(
  '/:id/reject',
  asyncHandler(async (req, res) => {
    const { a, party } = await load(req);
    assertCan('reject', a.status as AgreementStatus, party);
    const { reason } = parse(agreementRejectSchema, req.body ?? {});
    a.status = 'rejected';
    a.rejectionReason = reason || undefined;
    await a.save();
    void notify(
      a,
      'tenant',
      'Your agreement request was declined',
      reason ? `The owner declined your request: ${reason}` : 'The owner declined your request.',
    );
    res.json(await toView(a, req.user!));
  }),
);

agreementsRouter.patch(
  '/:id/cancel',
  asyncHandler(async (req, res) => {
    const { a, party } = await load(req);
    assertCan('cancel', a.status as AgreementStatus, party);
    a.status = 'cancelled';
    a.cancelledBy = a.get(party === 'tenant' ? 'tenantId' : 'ownerId') as Types.ObjectId;
    await a.save();
    void notify(
      a,
      party === 'tenant' ? 'owner' : 'tenant',
      'An agreement was cancelled',
      `The ${party} cancelled the agreement request.`,
    );
    res.json(await toView(a, req.user!));
  }),
);

agreementsRouter.post(
  '/:id/sign',
  asyncHandler(async (req, res) => {
    const { a, party } = await load(req);
    assertCan('sign', a.status as AgreementStatus, party);
    const { fullName } = parse(agreementSignSchema, req.body);
    const me = await User.findById(req.user!.id).select('name').lean();
    if (!me || !sameName(fullName, me.name)) {
      throw new HttpError(
        422,
        'Type your full name exactly as on your account',
        'VALIDATION_ERROR',
        [{ path: 'fullName', message: `Type your name as on your account: ${me?.name ?? ''}` }],
      );
    }
    const field = party === 'tenant' ? 'tenantSignature' : 'ownerSignature';
    if (a[field])
      throw new HttpError(409, 'You have already signed this agreement', 'ALREADY_SIGNED');
    const at = new Date();
    a[field] = { name: me.name, at, hash: signatureHash(canonicalAgreement(a), me.name, at) };
    const next = statusAfterSign(Boolean(a.tenantSignature), Boolean(a.ownerSignature));
    if (next === 'signed') {
      // Take the bed. Fails safely if the owner filled it in the meantime.
      const taken = await Property.updateOne(
        {
          _id: a.propertyId,
          occupancy: { $elemMatch: { sharing: a.sharing, bedsAvailable: { $gte: 1 } } },
        },
        { $inc: { 'occupancy.$.bedsAvailable': -1 } },
      );
      if (taken.modifiedCount === 0)
        throw new HttpError(
          409,
          'No beds are free for this sharing type any more. Ask the owner to update the listing.',
          'NO_BEDS',
        );
    }
    a.status = next;
    await a.save();
    if (next === 'signed')
      void notify(
        a,
        'both',
        'Your agreement is signed',
        'Both of you have signed. You can download the PDF from your dashboard.',
      );
    else
      void notify(
        a,
        party === 'tenant' ? 'owner' : 'tenant',
        'Please sign the agreement',
        `The ${party} has signed. Please sign too to complete the agreement.`,
      );
    res.json(await toView(a, req.user!));
  }),
);

agreementsRouter.get(
  '/:id/pdf',
  asyncHandler(async (req, res) => {
    const { a } = await load(req);
    if (a.status !== 'approved' && a.status !== 'signed') {
      throw new HttpError(
        409,
        'The PDF is available once the owner approves the request',
        'INVALID_STATE',
      );
    }
    const pdf = await renderAgreementPdf(await toView(a, { ...req.user!, role: 'admin' }));
    res
      .status(200)
      .type('application/pdf')
      .setHeader(
        'Content-Disposition',
        `attachment; filename="nestville-agreement-${String(a._id)}.pdf"`,
      )
      .setHeader('Cache-Control', 'private, no-store')
      .send(pdf);
  }),
);
