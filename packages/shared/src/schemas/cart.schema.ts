import { z } from 'zod';
import { MAX_CART_ITEM_QUANTITY } from '../constants/config';
import { idSchema, moneySchema, timestampSchema } from './common.schema';
import { productSummarySchema, variantSchema } from './product.schema';

const quantitySchema = z.int().min(1).max(MAX_CART_ITEM_QUANTITY);

/** POST /api/cart/items */
export const addCartItemSchema = z.object({
  variantId: idSchema,
  quantity: quantitySchema,
});

/** PATCH /api/cart/items/:id */
export const updateCartItemSchema = z.object({
  quantity: quantitySchema,
});

/** Random id of a guest cart, made by the API. Whoever has it can use the cart. */
export const cartSessionSchema = z.string().regex(/^[\w-]{43}$/, 'Invalid cart session');

/** POST /api/cart/merge: moves a guest's cart into the signed-in customer's. */
export const mergeCartSchema = z.object({
  sessionId: cartSessionSchema,
});

export const cartItemSchema = z.object({
  id: idSchema,
  quantity: z.int().min(1),
  unitPrice: moneySchema,
  lineTotal: moneySchema,
  /**
   * When the stock hold ends. null: it has ended, and the item may sell out.
   * Then variant.availableQuantity < quantity means there isn't enough left.
   */
  holdExpiresAt: timestampSchema.nullable(),
  /** availableQuantity doesn't include units this item is holding itself. */
  variant: variantSchema,
  product: productSummarySchema,
});

export const cartSchema = z.object({
  /** null until something is added. */
  id: idSchema.nullable(),
  /** Guests: keep this and send it back as X-Cart-Session. null for signed-in customers. */
  sessionId: cartSessionSchema.nullable(),
  items: z.array(cartItemSchema),
  itemCount: z.int().nonnegative(),
  subtotal: moneySchema,
});
