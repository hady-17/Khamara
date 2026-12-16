import type { ReturnStatus } from '../types/enums';

/**
 * Per-item return lifecycle. Returning one item doesn't change the order's
 * status; the order becomes RETURNED only when every item is REFUNDED.
 *
 *   REQUESTED ─► APPROVED ─► REFUNDED
 *       └──────► REJECTED
 */
export const RETURN_TRANSITIONS: Readonly<Record<ReturnStatus, readonly ReturnStatus[]>> = {
  REQUESTED: ['APPROVED', 'REJECTED'],
  APPROVED: ['REFUNDED'],
  REJECTED: [],
  REFUNDED: [],
};

/** Approving and refunding need the admin PIN (§8 Admin PIN System). */
export const PIN_REQUIRED_RETURN_STATUSES: readonly ReturnStatus[] = ['APPROVED', 'REFUNDED'];

export const canTransitionReturn = (from: ReturnStatus, to: ReturnStatus): boolean =>
  RETURN_TRANSITIONS[from].includes(to);

export const returnRequiresPin = (to: ReturnStatus): boolean =>
  PIN_REQUIRED_RETURN_STATUSES.includes(to);
