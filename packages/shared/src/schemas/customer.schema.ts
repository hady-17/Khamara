import { z } from 'zod';
import { loyaltyCardSchema } from './loyalty.schema';
import { idSchema, moneySchema } from './common.schema';
import { orderSchema } from './order.schema';
import { profileSchema } from './user.schema';

/** A row in GET /api/admin/customers. */
export const customerSummarySchema = z.object({
  id: idSchema,
  fullName: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
  orderCount: z.int().min(0),
  /** Orders that count as sales (not cancelled or returned). */
  totalSpent: moneySchema,
  pointsBalance: z.int(),
});

/** GET /api/admin/customers/:id */
export const customerDetailSchema = z.object({
  profile: profileSchema,
  orders: z.array(orderSchema),
  loyalty: loyaltyCardSchema,
});
