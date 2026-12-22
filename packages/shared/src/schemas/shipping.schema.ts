import { z } from 'zod';
import { LEBANON_REGIONS } from '../types/enums';
import { idSchema, moneySchema, patchOf, sortOrderSchema, textSchema } from './common.schema';

export const shippingZoneSchema = z.object({
  id: idSchema,
  nameEn: z.string(),
  nameAr: z.string(),
  /** Governorates this zone covers. */
  regions: z.array(z.enum(LEBANON_REGIONS)),
  fee: moneySchema,
  /** Estimated delivery time in days. */
  estDays: z.int().min(0),
});

export const createShippingZoneSchema = z.object({
  nameEn: textSchema(100),
  nameAr: textSchema(100),
  regions: z.array(z.enum(LEBANON_REGIONS)).min(1),
  fee: moneySchema,
  estDays: z.int().min(0).max(60),
});

/** What the admin sees: a zone customers can't order to is still listed. */
export const adminShippingZoneSchema = shippingZoneSchema.extend({
  isActive: z.boolean(),
  sortOrder: sortOrderSchema,
});

/** PATCH /api/admin/shipping-zones/:id */
export const updateShippingZoneSchema = patchOf(
  createShippingZoneSchema.extend({ isActive: z.boolean(), sortOrder: sortOrderSchema }),
);
