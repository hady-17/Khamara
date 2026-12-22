import type { Prisma } from '@abaya/db';
import {
  addressSnapshotSchema,
  productSnapshotSchema,
  type AdminOrder,
  type Order,
  type OrderEvent,
} from '@abaya/shared';

export const orderInclude = {
  items: { orderBy: { id: 'asc' } },
  payments: { orderBy: { createdAt: 'asc' } },
} satisfies Prisma.OrderInclude;

export const adminOrderInclude = {
  ...orderInclude,
  events: { orderBy: { createdAt: 'asc' } },
  user: { select: { email: true } },
} satisfies Prisma.OrderInclude;

type OrderRow = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;
type AdminOrderRow = Prisma.OrderGetPayload<{ include: typeof adminOrderInclude }>;
type EventRow = AdminOrderRow['events'][number];

const toItems = (items: OrderRow['items']) =>
  items.map((item) => ({
    id: item.id,
    variantId: item.variantId,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    lineTotal: item.lineTotal,
    productSnapshot: productSnapshotSchema.parse(item.productSnapshot),
  }));

const toPayments = (payments: OrderRow['payments']) =>
  payments.map((payment) => ({
    id: payment.id,
    method: payment.method,
    status: payment.status,
    amount: payment.amount,
    reference: payment.reference,
  }));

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
  items: toItems(order.items),
  payments: toPayments(order.payments),
  createdAt: order.createdAt.toISOString(),
  updatedAt: order.updatedAt.toISOString(),
});

const toOrderEvent = (event: EventRow): OrderEvent => ({
  id: event.id,
  toStatus: event.toStatus,
  note: event.note,
  createdAt: event.createdAt.toISOString(),
});

export const toAdminOrder = (order: AdminOrderRow): AdminOrder => ({
  ...toOrder(order),
  email: order.user?.email ?? order.guestEmail ?? null,
  cancelReason: order.cancelReason,
  events: order.events.map(toOrderEvent),
});
