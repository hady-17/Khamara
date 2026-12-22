import type { z } from 'zod';
import type {
  addressSnapshotSchema,
  adminOrderSchema,
  cancelOrderSchema,
  checkoutSchema,
  createReturnSchema,
  dashboardSchema,
  guestCheckoutSchema,
  manualOrderSchema,
  orderEventSchema,
  orderItemSchema,
  orderListQuerySchema,
  orderSchema,
  paymentSchema,
  productSnapshotSchema,
  returnSchema,
  updateOrderStatusSchema,
  updateReturnSchema,
} from '../schemas/order.schema';
import type {
  createShippingZoneSchema,
  shippingZoneSchema,
  updateShippingZoneSchema,
} from '../schemas/shipping.schema';
import type {
  adjustPointsSchema,
  loyaltyCardSchema,
  loyaltyTxSchema,
} from '../schemas/loyalty.schema';

export type Order = z.infer<typeof orderSchema>;
export type OrderItem = z.infer<typeof orderItemSchema>;
export type Payment = z.infer<typeof paymentSchema>;
export type AddressSnapshot = z.infer<typeof addressSnapshotSchema>;
export type ProductSnapshot = z.infer<typeof productSnapshotSchema>;
export type OrderListQuery = z.infer<typeof orderListQuerySchema>;
export type AdminOrder = z.infer<typeof adminOrderSchema>;
export type OrderEvent = z.infer<typeof orderEventSchema>;
export type Dashboard = z.infer<typeof dashboardSchema>;

export type CheckoutInput = z.input<typeof checkoutSchema>;
export type GuestCheckoutInput = z.input<typeof guestCheckoutSchema>;
export type UpdateOrderStatusInput = z.input<typeof updateOrderStatusSchema>;
export type CancelOrderInput = z.input<typeof cancelOrderSchema>;
export type Return = z.infer<typeof returnSchema>;
export type CreateReturnInput = z.input<typeof createReturnSchema>;
export type UpdateReturnInput = z.input<typeof updateReturnSchema>;

export type ShippingZone = z.infer<typeof shippingZoneSchema>;
export type CreateShippingZoneInput = z.input<typeof createShippingZoneSchema>;
export type UpdateShippingZoneInput = z.input<typeof updateShippingZoneSchema>;

export type LoyaltyCard = z.infer<typeof loyaltyCardSchema>;
export type LoyaltyTx = z.infer<typeof loyaltyTxSchema>;
export type AdjustPointsInput = z.input<typeof adjustPointsSchema>;

export type ManualOrderInput = z.input<typeof manualOrderSchema>;
