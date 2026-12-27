import { z } from 'zod';
import { MAX_STOCK } from '../constants/config';
import {
  idSchema,
  paginationQuerySchema,
  pinSchema,
  queryTextSchema,
  stockSchema,
  textSchema,
} from './common.schema';

/** A variant's stock, as shown in the admin. */
export const inventoryItemSchema = z.object({
  variantId: idSchema,
  sku: z.string(),
  size: z.string(),
  color: z.string(),
  product: z.object({
    id: idSchema,
    slug: z.string(),
    nameEn: z.string(),
    nameAr: z.string(),
  }),
  /** False if the variant or its product is hidden. */
  isActive: z.boolean(),
  /** Units on the shelf. */
  quantity: z.int(),
  /** Of those, units held in customers' carts. */
  reservedQuantity: z.int(),
  /** Units that can still be sold. */
  availableQuantity: z.int().nonnegative(),
});

/** GET /api/admin/inventory query. */
export const inventoryListQuerySchema = paginationQuerySchema.extend({
  q: queryTextSchema(100).optional(),
  /** Only variants with at most this many left to sell. 0 = sold out. */
  maxAvailable: z.coerce.number().pipe(stockSchema).optional(),
});

/** PATCH /api/admin/inventory/:variantId. Send either `adjustment` or `quantity`. */
export const updateInventorySchema = z
  .object({
    /** Units to add, or remove if negative. Best for deliveries and damages. */
    adjustment: z
      .int()
      .min(-MAX_STOCK)
      .max(MAX_STOCK)
      .refine((n) => n !== 0, 'Must not be 0')
      .optional(),
    /** The exact number on the shelf, after counting. */
    quantity: stockSchema.optional(),
    /** Kept in the audit log. */
    reason: textSchema(200).optional(),
  })
  .refine((b) => (b.adjustment === undefined) !== (b.quantity === undefined), {
    message: 'Send either adjustment or quantity',
  });

/** The same, with the admin's PIN: changing a stock count needs it. */
export const updateInventoryRequestSchema = updateInventorySchema.and(z.object({ pin: pinSchema }));

export const variantIdParamsSchema = z.object({ variantId: idSchema });
