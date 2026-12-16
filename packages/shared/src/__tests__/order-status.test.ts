import { describe, expect, it } from 'vitest';
import {
  ORDER_STATUSES,
  ORDER_TRANSITIONS,
  adminTransitions,
  canTransition,
  isCancellable,
  isReturnable,
  isTerminalStatus,
} from '../index';

describe('order state machine', () => {
  it('follows the documented happy path', () => {
    const path = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'] as const;
    for (let i = 0; i < path.length - 1; i++) {
      expect(canTransition(path[i]!, path[i + 1]!)).toBe(true);
    }
  });

  it('allows cancelling only before delivery', () => {
    for (const s of ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED'] as const) {
      expect(isCancellable(s)).toBe(true);
    }
    expect(isCancellable('DELIVERED')).toBe(false);
    expect(isCancellable('RETURNED')).toBe(false);
  });

  it('rejects skipping steps and going backwards', () => {
    expect(canTransition('PENDING', 'SHIPPED')).toBe(false);
    expect(canTransition('SHIPPED', 'CONFIRMED')).toBe(false);
    expect(canTransition('PENDING', 'RETURNED')).toBe(false);
  });

  it('only reaches RETURNED from DELIVERED, and never via an admin action', () => {
    expect(canTransition('DELIVERED', 'RETURNED')).toBe(true);
    expect(adminTransitions('DELIVERED')).toEqual([]);
    expect(adminTransitions('PENDING')).toEqual(['CONFIRMED', 'CANCELLED']);
  });

  it('only allows returns on delivered orders', () => {
    expect(isReturnable('DELIVERED')).toBe(true);
    expect(isReturnable('SHIPPED')).toBe(false);
  });

  it('has no transitions out of terminal states', () => {
    expect(isTerminalStatus('RETURNED')).toBe(true);
    expect(isTerminalStatus('CANCELLED')).toBe(true);
    expect(isTerminalStatus('PENDING')).toBe(false);
  });

  it('defines transitions for every status, targeting only real statuses', () => {
    expect(Object.keys(ORDER_TRANSITIONS).sort()).toEqual([...ORDER_STATUSES].sort());
    for (const targets of Object.values(ORDER_TRANSITIONS)) {
      for (const t of targets) expect(ORDER_STATUSES).toContain(t);
    }
  });
});
