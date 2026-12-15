import type { AgreementStatus } from '@nestville/shared';
import { HttpError } from '../lib/httpError.js';

export type Party = 'tenant' | 'owner';
export type AgreementAction = 'approve' | 'reject' | 'sign' | 'cancel';

/**
 * The agreement state machine.
 *   requested --approve(owner)--> approved --sign(both)--> signed
 *   requested --reject(owner)--> rejected
 *   requested | approved --cancel(either)--> cancelled
 * Signing keeps the status "approved" until the second signature arrives.
 */
const RULES: Record<AgreementAction, { from: AgreementStatus[]; by: Party[] }> = {
  approve: { from: ['requested'], by: ['owner'] },
  reject: { from: ['requested'], by: ['owner'] },
  sign: { from: ['approved'], by: ['tenant', 'owner'] },
  cancel: { from: ['requested', 'approved'], by: ['tenant', 'owner'] },
};

export function canDo(
  action: AgreementAction,
  status: AgreementStatus,
  party: Party | null,
): boolean {
  const r = RULES[action];
  return party !== null && r.from.includes(status) && r.by.includes(party);
}

export function assertCan(action: AgreementAction, status: AgreementStatus, party: Party | null) {
  if (party === null) throw new HttpError(403, 'Only the tenant or the owner can do this');
  if (!RULES[action].by.includes(party))
    throw new HttpError(
      403,
      `Only the ${RULES[action].by.join(' or ')} can ${action} this agreement`,
    );
  if (!RULES[action].from.includes(status)) {
    throw new HttpError(
      409,
      `This agreement is ${status}, so it can't be ${action === 'sign' ? 'signed' : `${action}d`} now`,
      'INVALID_STATE',
    );
  }
}

/** Status after a signature: signed once both sides have signed. */
export const statusAfterSign = (hasTenant: boolean, hasOwner: boolean): AgreementStatus =>
  hasTenant && hasOwner ? 'signed' : 'approved';

/** The typed name must match the account name (case and extra spaces ignored). */
export const sameName = (a: string, b: string) =>
  a.trim().replace(/\s+/g, ' ').toLowerCase() === b.trim().replace(/\s+/g, ' ').toLowerCase();
