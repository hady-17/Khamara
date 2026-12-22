import { z } from 'zod';
import { LOYALTY_TX_TYPES } from '../types/enums';
import { idSchema, pinSchema, textSchema, timestampSchema } from './common.schema';

export const loyaltyTxSchema = z.object({
  id: idSchema,
  /** Positive for earned/added points, negative for redeemed/removed. */
  points: z.int(),
  type: z.enum(LOYALTY_TX_TYPES),
  note: z.string().nullable(),
  createdAt: timestampSchema,
});

export const loyaltyCardSchema = z.object({
  id: idSchema,
  cardNumber: z.string(),
  pointsBalance: z.int(),
  transactions: z.array(loyaltyTxSchema),
});

/** POST /api/admin/loyalty/:cardId/adjust (PIN required). */
export const adjustPointsSchema = z.object({
  points: z
    .int()
    .refine((n) => n !== 0, 'Points cannot be zero')
    .refine((n) => Math.abs(n) <= 100_000, 'Adjustment too large'),
  note: textSchema(500),
  pin: pinSchema,
});

// ---------- Admin: customers ----------

export const customerListQuerySchema = z.object({ q: z.string().trim().max(100).optional() });
export const userIdParamsSchema = z.object({ userId: idSchema });
