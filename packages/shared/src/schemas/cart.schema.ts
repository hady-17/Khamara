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

/** POST /api/cart/merge — the guest cart's session id. */
export const mergeCartSchema = z.object({
  sessionId: z.string().min(1).max(128),
});

export const cartItemSchema = z.object({
  id: idSchema,
  quantity: z.int().min(1),
  unitPrice: moneySchema,
  lineTotal: moneySchema,
  /** When the stock hold lapses and the item is dropped (§9 Cart Hold System). */
  holdExpiresAt: timestampSchema,
  variant: variantSchema,
  product: productSummarySchema,
});

export const cartSchema = z.object({
  id: idSchema,
  items: z.array(cartItemSchema),
  itemCount: z.int().nonnegative(),
  subtotal: moneySchema,
});
