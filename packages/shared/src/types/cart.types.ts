import type { z } from 'zod';
import type {
  addCartItemSchema,
  cartItemSchema,
  cartSchema,
  mergeCartSchema,
  updateCartItemSchema,
} from '../schemas/cart.schema';

export type Cart = z.infer<typeof cartSchema>;
export type CartItem = z.infer<typeof cartItemSchema>;
export type AddCartItemInput = z.input<typeof addCartItemSchema>;
export type UpdateCartItemInput = z.input<typeof updateCartItemSchema>;
export type MergeCartInput = z.input<typeof mergeCartSchema>;
