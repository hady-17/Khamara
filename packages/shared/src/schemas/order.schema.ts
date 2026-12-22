import { z } from 'zod';
import { MAX_STOCK } from '../constants/config';
import { ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES, RETURN_STATUSES } from '../types/enums';
import {
  currencySchema,
  emailSchema,
  idSchema,
  lebanesePhoneSchema,
  moneySchema,
  paginationQuerySchema,
  pinSchema,
  textSchema,
  timestampSchema,
} from './common.schema';
import { addressInputSchema } from './user.schema';

export const orderStatusSchema = z.enum(ORDER_STATUSES);
export const paymentMethodSchema = z.enum(PAYMENT_METHODS);

/** Address copied onto the order at checkout so later edits don't change history. */
export const addressSnapshotSchema = addressInputSchema.extend({
  fullName: z.string(),
  phone: z.string(),
});

/** Product state copied onto each order item at checkout (snapshot pattern). */
export const productSnapshotSchema = z.object({
  productId: idSchema,
  slug: z.string(),
  nameEn: z.string(),
  nameAr: z.string(),
  sku: z.string(),
  size: z.string(),
  color: z.string(),
  imageUrl: z.url().nullable(),
});

export const orderItemSchema = z.object({
  id: idSchema,
  /** null once the variant has been deleted. productSnapshot keeps what was bought. */
  variantId: idSchema.nullable(),
  quantity: z.int().min(1),
  unitPrice: moneySchema,
  lineTotal: moneySchema,
  productSnapshot: productSnapshotSchema,
});

export const paymentSchema = z.object({
  id: idSchema,
  method: paymentMethodSchema,
  status: z.enum(PAYMENT_STATUSES),
  amount: moneySchema,
  reference: z.string().nullable(),
});

export const orderSchema = z.object({
  id: idSchema,
  /** Short human-facing number, e.g. "10234". */
  orderNumber: z.string(),
  status: orderStatusSchema,
  /** Currency all of this order's amounts are in. */
  currency: currencySchema,
  subtotal: moneySchema,
  shippingFee: moneySchema,
  total: moneySchema,
  addressSnapshot: addressSnapshotSchema,
  notes: z.string().nullable(),
  items: z.array(orderItemSchema),
  payments: z.array(paymentSchema),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

/** One step in the order status history. */
export const orderEventSchema = z.object({
  id: idSchema,
  toStatus: orderStatusSchema,
  note: z.string().nullable(),
  createdAt: timestampSchema,
});

/** Full order with admin-only fields (email, cancelReason, events). */
export const adminOrderSchema = orderSchema.extend({
  /** User email, guest email, or null if the guest didn't leave one. */
  email: z.string().nullable(),
  cancelReason: z.string().nullable(),
  /** Oldest first. */
  events: z.array(orderEventSchema),
});

export const dashboardSchema = z.object({
  /** The last 30 days, oldest first. Each entry covers one day. CANCELLED/RETURNED excluded. */
  days: z.array(z.object({ date: z.string(), sales: moneySchema, orders: z.int().min(0) })),
  /** Total sales in the 30 days before the current window. */
  previousSales: moneySchema,
  statusCounts: z.record(orderStatusSchema, z.int().min(0)),
  /** Ten most recent orders. */
  recentOrders: z.array(orderSchema),
});

// ---------- Checkout ----------

const checkoutBase = z.object({
  shippingZoneId: idSchema,
  /** Phase 1 is cash on delivery only. */
  paymentMethod: paymentMethodSchema.extract(['COD']).default('COD'),
  notes: z.string().trim().max(500).nullable().default(null),
  /**
   * The total the customer was shown, shipping included. If a price, fee or the
   * cart has changed since, the order is refused instead of charging another amount.
   */
  expectedTotal: moneySchema.optional(),
});

/** POST /api/checkout — use a saved address or enter a new one. */
export const checkoutSchema = checkoutBase
  .extend({
    /** Who receives the order. Anything left out comes from the profile. */
    contact: z
      .object({ fullName: textSchema(120).optional(), phone: lebanesePhoneSchema.optional() })
      .optional(),
  })
  .and(z.union([z.object({ addressId: idSchema }), z.object({ address: addressInputSchema })]));

/** POST /api/checkout/guest — no account, so contact details are required. */
export const guestCheckoutSchema = checkoutBase.extend({
  /** The guest cart being ordered (Cart.sessionId). */
  sessionId: z.string().min(1).max(128),
  contact: z.object({
    fullName: textSchema(120),
    phone: lebanesePhoneSchema,
    email: emailSchema.optional(),
  }),
  address: addressInputSchema,
});

// ---------- Admin ----------

export const orderListQuerySchema = paginationQuerySchema.extend({
  status: orderStatusSchema.optional(),
  q: z.string().trim().max(100).optional(),
});

/** PATCH /api/admin/orders/:id/status. RETURNED is set by the system, never sent here. */
export const updateOrderStatusSchema = z.object({
  status: orderStatusSchema.exclude(['RETURNED']),
  note: z.string().trim().max(500).optional(),
});

/** POST /api/admin/orders/:id/cancel */
export const cancelOrderSchema = z.object({
  reason: textSchema(500),
});

// ---------- Returns (per order item) ----------

export const returnStatusSchema = z.enum(RETURN_STATUSES);

export const returnSchema = z.object({
  id: idSchema,
  orderId: idSchema,
  orderItemId: idSchema,
  /** How many units of the order item are being returned. */
  quantity: z.int().min(1),
  reason: z.string(),
  status: returnStatusSchema,
  refundAmount: moneySchema.nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

/**
 * POST /api/admin/returns — the store records a return when the customer
 * gets in touch. Starts as REQUESTED; no PIN needed to log it.
 */
export const createReturnSchema = z.object({
  orderId: idSchema,
  orderItemId: idSchema,
  quantity: z.int().min(1),
  reason: textSchema(500),
});

/**
 * PATCH /api/admin/returns/:id. Approving or refunding needs the PIN
 * (returnRequiresPin); refundAmount is required when refunding.
 */
export const updateReturnSchema = z
  .object({
    status: returnStatusSchema.exclude(['REQUESTED']),
    refundAmount: moneySchema.optional(),
    note: z.string().trim().max(500).optional(),
    pin: pinSchema.optional(),
  })
  .refine((r) => r.status === 'REJECTED' || r.pin !== undefined, {
    message: 'PIN is required to approve or refund a return',
    path: ['pin'],
  })
  .refine((r) => r.status !== 'REFUNDED' || r.refundAmount !== undefined, {
    message: 'refundAmount is required when refunding',
    path: ['refundAmount'],
  });

// ---------- Admin order editing (PIN required) ----------

export const orderItemParamsSchema = z.object({ id: idSchema, itemId: idSchema });

/** DELETE /api/admin/orders/:id/items/:itemId */
export const deleteOrderItemSchema = z.object({ pin: pinSchema });

/** PATCH /api/admin/orders/:id/items/:itemId */
export const updateOrderItemSchema = z.object({
  quantity: z.int().min(1).max(MAX_STOCK),
  pin: pinSchema,
});

/** GET /api/admin/returns */
export const returnListQuerySchema = z.object({ orderId: idSchema });

/** POST /api/admin/orders: an order taken by phone or in person, for an account or a guest. */
export const manualOrderSchema = z
  .object({
    customerId: idSchema.optional(),
    guest: z
      .object({
        fullName: textSchema(120),
        phone: lebanesePhoneSchema,
        email: emailSchema.optional(),
      })
      .optional(),
    address: z.object({
      region: addressInputSchema.shape.region,
      city: textSchema(100),
      line1: textSchema(200),
    }),
    shippingZoneId: idSchema,
    items: z
      .array(z.object({ variantId: idSchema, quantity: z.int().min(1).max(MAX_STOCK) }))
      .min(1)
      .max(50),
    notes: z.string().trim().max(500).optional(),
  })
  .refine((o) => (o.customerId === undefined) !== (o.guest === undefined), {
    message: 'Give either customerId or guest',
    path: ['customerId'],
  });
