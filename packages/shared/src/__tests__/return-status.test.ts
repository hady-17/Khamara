import { describe, expect, it } from 'vitest';
import {
  RETURN_STATUSES,
  RETURN_TRANSITIONS,
  canTransitionReturn,
  returnRequiresPin,
  updateReturnSchema,
} from '../index';

describe('per-item return lifecycle', () => {
  it('goes requested → approved → refunded', () => {
    expect(canTransitionReturn('REQUESTED', 'APPROVED')).toBe(true);
    expect(canTransitionReturn('APPROVED', 'REFUNDED')).toBe(true);
  });

  it('can be rejected only while requested', () => {
    expect(canTransitionReturn('REQUESTED', 'REJECTED')).toBe(true);
    expect(canTransitionReturn('APPROVED', 'REJECTED')).toBe(false);
  });

  it('cannot skip approval or reopen', () => {
    expect(canTransitionReturn('REQUESTED', 'REFUNDED')).toBe(false);
    expect(canTransitionReturn('REJECTED', 'REQUESTED')).toBe(false);
    expect(canTransitionReturn('REFUNDED', 'APPROVED')).toBe(false);
  });

  it('needs the PIN to approve or refund, not to reject', () => {
    expect(returnRequiresPin('APPROVED')).toBe(true);
    expect(returnRequiresPin('REFUNDED')).toBe(true);
    expect(returnRequiresPin('REJECTED')).toBe(false);
  });

  it('defines transitions for every status', () => {
    expect(Object.keys(RETURN_TRANSITIONS).sort()).toEqual([...RETURN_STATUSES].sort());
  });
});

describe('updateReturnSchema', () => {
  it('requires a PIN to approve', () => {
    expect(updateReturnSchema.safeParse({ status: 'APPROVED' }).success).toBe(false);
    expect(updateReturnSchema.safeParse({ status: 'APPROVED', pin: '1234' }).success).toBe(true);
  });

  it('requires a refund amount to refund', () => {
    expect(updateReturnSchema.safeParse({ status: 'REFUNDED', pin: '1234' }).success).toBe(false);
    expect(
      updateReturnSchema.safeParse({ status: 'REFUNDED', pin: '1234', refundAmount: 4500 }).success,
    ).toBe(true);
  });

  it('allows rejecting without a PIN', () => {
    expect(updateReturnSchema.safeParse({ status: 'REJECTED', note: 'Worn' }).success).toBe(true);
  });

  it('cannot move a return back to REQUESTED', () => {
    expect(updateReturnSchema.safeParse({ status: 'REQUESTED', pin: '1234' }).success).toBe(false);
  });
});
