import { createHash } from 'node:crypto';
import { costBreakdown, type CostInput } from '@nestville/shared';

/** The parts of a listing the clauses are built from (a document, lean object or plain draft). */
export type TermsSource = CostInput & {
  food?: {
    type?: string | null;
    mealsPerDay?: number | null;
    chargeMonthly?: number | null;
  } | null;
  rules?: {
    closingTime?: string | null;
    visitors?: string | null;
    overnightGuests?: boolean | null;
    smoking?: boolean | null;
    alcohol?: boolean | null;
    quietHours?: string | null;
    otherRules?: string[] | null;
  } | null;
};

const inr = (n: number) => `Rs. ${n.toLocaleString('en-IN')}`;
const yesNo = (b: unknown, yes: string, no: string) => (b ? yes : no);

const VISITORS: Record<string, string> = {
  none: 'Visitors are not allowed inside the premises.',
  daytime: 'Visitors are allowed during the day only.',
  'family-only': 'Only family members may visit.',
  any: 'Visitors are allowed.',
};

/** Builds the agreement clauses from the listing's rules and charges, plus the owner's own terms. */
export function generateTerms(
  p: TermsSource,
  a: { sharing: number; rent: number; deposit: number; noticeDays: number; durationMonths: number },
  extraTerms: string[] = [],
): string[] {
  const cost = costBreakdown(p, a.sharing);
  const u = p.utilities;
  const r = p.rules;
  const terms = [
    `Monthly rent of ${inr(a.rent)} for a ${a.sharing}-sharing bed is payable by the 5th of every month.`,
    `A refundable security deposit of ${inr(a.deposit)} is paid before moving in and returned within 15 days of moving out, less any agreed dues or damages.`,
    `The stay is for ${a.durationMonths} month${a.durationMonths === 1 ? '' : 's'}. Either side may end it with ${a.noticeDays} days' written notice.`,
  ];
  if (p.food?.type && p.food.type !== 'none') {
    terms.push(
      `Food (${p.food.type === 'veg' ? 'vegetarian' : 'veg and non-veg'}, ${p.food.mealsPerDay ?? 0} meals a day) costs ${inr(cost.food)} a month.`,
    );
  }
  terms.push(
    u?.electricity === 'metered'
      ? `Electricity is charged by meter reading at ${inr(u.ratePerUnit ?? 0)} per unit.`
      : 'Electricity is included in the rent.',
  );
  if (u?.inverterBackup)
    terms.push(`Inverter backup is provided for ${inr(cost.inverter)} a month.`);
  if (u?.wifi)
    terms.push(
      cost.wifi ? `Wi-Fi is provided for ${inr(cost.wifi)} a month.` : 'Wi-Fi is included.',
    );
  if (p.maintenanceMonthly) terms.push(`Maintenance is ${inr(p.maintenanceMonthly)} a month.`);
  terms.push(
    r?.closingTime
      ? `The main gate closes at ${r.closingTime}.`
      : 'There is no fixed gate closing time.',
    VISITORS[r?.visitors ?? 'daytime'] ?? VISITORS.daytime!,
    yesNo(
      r?.overnightGuests,
      'Overnight guests are allowed with prior notice.',
      'Overnight guests are not allowed.',
    ),
    yesNo(
      r?.smoking,
      'Smoking is allowed only in open areas.',
      'Smoking is not allowed on the premises.',
    ),
    yesNo(
      r?.alcohol,
      'Alcohol is allowed in moderation.',
      'Alcohol is not allowed on the premises.',
    ),
  );
  if (r?.quietHours) terms.push(`Quiet hours: ${r.quietHours}.`);
  for (const t of r?.otherRules ?? []) terms.push(t);
  for (const t of extraTerms) if (t.trim()) terms.push(t.trim());
  return terms;
}

export interface CanonicalAgreement {
  id: string;
  propertyId: string;
  ownerId: string;
  tenantId: string;
  sharing: number;
  rent: number;
  deposit: number;
  startDate: string;
  durationMonths: number;
  noticeDays: number;
  terms: string[];
}

/** Stable JSON (fixed key order) of what is being signed. */
export function canonicalAgreement(a: {
  _id: unknown;
  propertyId: unknown;
  ownerId: unknown;
  tenantId: unknown;
  sharing: number;
  rent: number;
  deposit: number;
  startDate: Date;
  durationMonths: number;
  noticeDays?: number | null;
  terms?: string[] | null;
}): string {
  const c: CanonicalAgreement = {
    id: String(a._id),
    propertyId: String(a.propertyId),
    ownerId: String(a.ownerId),
    tenantId: String(a.tenantId),
    sharing: a.sharing,
    rent: a.rent,
    deposit: a.deposit,
    startDate: new Date(a.startDate).toISOString().slice(0, 10),
    durationMonths: a.durationMonths,
    noticeDays: a.noticeDays ?? 30,
    terms: [...(a.terms ?? [])],
  };
  return JSON.stringify(c);
}

/** SHA-256 over the canonical agreement + the typed name + the ISO time of signing. */
export function signatureHash(canonical: string, name: string, at: Date): string {
  return createHash('sha256').update(`${canonical}\n${name}\n${at.toISOString()}`).digest('hex');
}
