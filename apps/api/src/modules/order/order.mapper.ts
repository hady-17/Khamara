import type { Prisma } from '@abaya/db';
import { addressSnapshotSchema, productSnapshotSchema, type Order } from '@abaya/shared';

export const orderInclude = {
  items: { orderBy: { id: 'asc' } },
  payments: { orderBy: { createdAt: 'asc' } },
} satisfies Prisma.OrderInclude;

type OrderRow = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

export const toOrder = (order: OrderRow): Order => ({
  id: order.id,
  orderNumber: String(order.orderNumber),
  status: order.status,
  currency: order.currency,
  subtotal: order.subtotal,
  shippingFee: order.shippingFee,
  total: order.total,
  addressSnapshot: addressSnapshotSchema.parse(order.addressSnapshot),
  notes: order.notes,
  items: order.items.map((item) => ({
    id: item.id,
    variantId: item.variantId,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    lineTotal: item.lineTotal,
    productSnapshot: productSnapshotSchema.parse(item.productSnapshot),
  })),
  payments: order.payments.map((payment) => ({
    id: payment.id,
    method: payment.method,
    status: payment.status,
    amount: payment.amount,
    reference: payment.reference,
  })),
  createdAt: order.createdAt.toISOString(),
  updatedAt: order.updatedAt.toISOString(),
});
