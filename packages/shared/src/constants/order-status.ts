import type { OrderStatus } from '../types/enums';

/**
 * Allowed order status transitions (documentation §9).
 * The API's order.state-machine enforces this; the admin UI uses it to show
 * only the actions that are valid for an order's current status.
 *
 * Returns don't move the order: they're tracked per item (see return-status.ts).
 * DELIVERED → RETURNED happens automatically once every item is returned and refunded.
 */
export const ORDER_TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED', 'CANCELLED'],
  DELIVERED: ['RETURNED'],
  RETURNED: [],
  CANCELLED: [],
};

/** Transitions the system makes on its own; the admin UI shouldn't offer them as buttons. */
export const SYSTEM_ONLY_TRANSITIONS: readonly (readonly [OrderStatus, OrderStatus])[] = [
  ['DELIVERED', 'RETURNED'],
];

export const canTransition = (from: OrderStatus, to: OrderStatus): boolean =>
  ORDER_TRANSITIONS[from].includes(to);

export const isSystemOnlyTransition = (from: OrderStatus, to: OrderStatus): boolean =>
  SYSTEM_ONLY_TRANSITIONS.some(([f, t]) => f === from && t === to);

/** Statuses an admin can move the order to from `from` (what the UI shows as actions). */
export const adminTransitions = (from: OrderStatus): OrderStatus[] =>
  ORDER_TRANSITIONS[from].filter((to) => !isSystemOnlyTransition(from, to));

export const isTerminalStatus = (status: OrderStatus): boolean =>
  ORDER_TRANSITIONS[status].length === 0;

/** Customers can't cancel themselves; this is for the admin cancel action. */
export const isCancellable = (status: OrderStatus): boolean => canTransition(status, 'CANCELLED');

/** Items can only be returned once the order has been delivered. */
export const isReturnable = (status: OrderStatus): boolean => status === 'DELIVERED';
