import { z } from 'zod';
import { localeSchema, patchOf, textSchema, timestampSchema } from './common.schema';

/** The store-wide settings row (`store_config`). */
export const storeSettingsSchema = z.object({
  storeName: z.string(),
  /** How long a cart keeps the stock of what's in it. */
  cartHoldMinutes: z
    .int()
    .min(1)
    .max(24 * 60),
  /** Points earned per whole USD of items on a delivered order. 0 turns earning off. */
  loyaltyPointsPerUsd: z.int().min(0).max(1000),
  defaultLocale: localeSchema,
  updatedAt: timestampSchema,
});

/** PATCH /api/admin/settings */
export const updateSettingsSchema = patchOf(
  z.object({
    storeName: textSchema(100),
    cartHoldMinutes: storeSettingsSchema.shape.cartHoldMinutes,
    loyaltyPointsPerUsd: storeSettingsSchema.shape.loyaltyPointsPerUsd,
    defaultLocale: localeSchema,
  }),
);
