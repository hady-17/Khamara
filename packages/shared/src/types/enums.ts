/**
 * Every enum is a const tuple (the runtime values, used by Zod and the UI)
 * plus a union type of the same name.
 */

export const LOCALES = ['ar', 'en'] as const;
export type Locale = (typeof LOCALES)[number];

export const ORDER_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  /** Every item returned and refunded. Set by the system, not by an admin action. */
  'RETURNED',
  'CANCELLED',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Supported currencies. USD only for now; add codes here to go multi-currency. */
export const CURRENCIES = ['USD'] as const;
export type Currency = (typeof CURRENCIES)[number];

export const PAYMENT_METHODS = ['COD', 'WHISH'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = ['PENDING', 'PAID', 'FAILED', 'REFUNDED'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

/** Per-item return lifecycle (see constants/return-status.ts). */
export const RETURN_STATUSES = ['REQUESTED', 'APPROVED', 'REJECTED', 'REFUNDED'] as const;
export type ReturnStatus = (typeof RETURN_STATUSES)[number];

export const LOYALTY_TX_TYPES = ['EARN', 'REDEEM', 'MANUAL'] as const;
export type LoyaltyTxType = (typeof LOYALTY_TX_TYPES)[number];

export const DISCOUNT_TYPES = ['PERCENTAGE', 'FIXED'] as const;
export type DiscountType = (typeof DISCOUNT_TYPES)[number];

/** Lebanon's governorates. Addresses pick one; shipping zones cover one or more. */
export const LEBANON_REGIONS = [
  'Beirut',
  'Mount Lebanon',
  'North',
  'Akkar',
  'Bekaa',
  'Baalbek-Hermel',
  'South',
  'Nabatieh',
] as const;
export type LebanonRegion = (typeof LEBANON_REGIONS)[number];

export const PRODUCT_SORTS = ['newest', 'price_asc', 'price_desc', 'name'] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];
