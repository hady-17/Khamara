import type { DiscountType } from '../types/enums';

/** A bundle can hold this many different products, and this many of each. */
export const MAX_BUNDLE_PRODUCTS = 12;
export const MAX_BUNDLE_QUANTITY = 10;

export type BundlePricing = {
  /** The pieces bought separately: each price × quantity. */
  subtotal: number;
  /** What the bundle takes off. Never more than the subtotal. */
  discount: number;
  /** What the bundle costs: the subtotal less the discount. */
  total: number;
};

/**
 * What a bundle costs, in minor units. A percentage is rounded to the nearest unit. The discount
 * is held to the subtotal, so a price that dropped since the bundle was made can't go negative.
 */
export function bundlePricing(
  items: readonly { price: number; quantity: number }[],
  discountType: DiscountType,
  discountValue: number,
): BundlePricing {
  const subtotal = items.reduce((sum, { price, quantity }) => sum + price * quantity, 0);
  const wanted =
    discountType === 'PERCENTAGE' ? Math.round((subtotal * discountValue) / 100) : discountValue;
  const discount = Math.min(Math.max(wanted, 0), subtotal);
  return { subtotal, discount, total: subtotal - discount };
}
