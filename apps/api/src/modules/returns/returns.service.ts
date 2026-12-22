import { type Prisma, prisma } from '@abaya/db';
import {
  canTransitionReturn,
  returnRequiresPin,
  type Return,
  type createReturnSchema,
  type updateReturnSchema,
} from '@abaya/shared';
import type { z } from 'zod';
import { recordAudit, type Actor } from '../../lib/audit';
import { HttpError } from '../../lib/http-error';
import { verifyPin } from '../../lib/pin';

type Row = Prisma.ReturnGetPayload<object>;

const toReturn = (r: Row): Return => ({
  id: r.id,
  orderId: r.orderId,
  orderItemId: r.orderItemId,
  quantity: r.quantity,
  reason: r.reason,
  status: r.status,
  refundAmount: r.refundAmount,
  createdAt: r.createdAt.toISOString(),
  updatedAt: r.updatedAt.toISOString(),
});

export async function listReturns(orderId: string): Promise<Return[]> {
  const rows = await prisma.return.findMany({ where: { orderId }, orderBy: { createdAt: 'asc' } });
  return rows.map(toReturn);
}

export async function createReturn(
  input: z.infer<typeof createReturnSchema>,
  actor: Actor,
): Promise<Return> {
  const created = await prisma.$transaction(async (tx) => {
    // Two returns logged at once for one item must not both fit in what's left.
    await tx.$queryRaw`SELECT id FROM order_items WHERE id = ${input.orderItemId}::uuid FOR UPDATE`;
    const item = await tx.orderItem.findFirst({
      where: { id: input.orderItemId, orderId: input.orderId },
      include: { order: { select: { status: true } }, returns: true },
    });
    if (!item) throw HttpError.notFound();
    if (item.order.status !== 'DELIVERED') {
      throw new HttpError(409, 'ORDER_NOT_DELIVERED', 'Only delivered orders can be returned');
    }
    const taken = item.returns
      .filter((r) => r.status !== 'REJECTED')
      .reduce((sum, r) => sum + r.quantity, 0);
    if (input.quantity > item.quantity - taken) {
      throw new HttpError(409, 'RETURN_TOO_MANY', 'More than what is left to return');
    }
    const row = await tx.return.create({ data: { ...input, adminId: actor.adminId } });
    await recordAudit(tx, actor, {
      action: 'return.create',
      entity: 'return',
      entityId: row.id,
      after: { orderId: input.orderId, quantity: input.quantity },
    });
    return row;
  });
  return toReturn(created);
}

export async function updateReturn(
  id: string,
  { status, refundAmount, note, pin }: z.infer<typeof updateReturnSchema>,
  actor: Actor,
): Promise<Return> {
  if (returnRequiresPin(status)) {
    if (!pin) throw HttpError.badRequest('PIN is required');
    await verifyPin(actor.adminId, pin);
  }
  const updated = await prisma.$transaction(async (tx) => {
    const current = await tx.return.findUnique({ where: { id }, include: { orderItem: true } });
    if (!current) throw HttpError.notFound();
    if (!canTransitionReturn(current.status, status)) {
      throw new HttpError(
        409,
        'BAD_TRANSITION',
        `A ${current.status.toLowerCase()} return can't become ${status.toLowerCase()}`,
      );
    }
    const maxRefund = current.orderItem.unitPrice * current.quantity;
    if (status === 'REFUNDED' && (refundAmount ?? 0) > maxRefund) {
      throw HttpError.badRequest('The refund is more than the returned items cost');
    }

    // Only if nobody changed it since it was read: a refund must restock once.
    const moved = await tx.return.updateMany({
      where: { id, status: current.status },
      data: {
        status,
        adminId: actor.adminId,
        ...(note !== undefined && { note }),
        ...(status === 'REFUNDED' && { refundAmount }),
      },
    });
    if (!moved.count) throw new HttpError(409, 'CONFLICT', 'The return was just changed');
    const row = await tx.return.findUniqueOrThrow({ where: { id } });
    if (status === 'REFUNDED') await restockAndClose(tx, row, actor);
    await recordAudit(tx, actor, {
      action: `return.${status.toLowerCase()}`,
      entity: 'return',
      entityId: id,
      before: { status: current.status },
      after: { status, refundAmount: refundAmount ?? null },
    });
    return row;
  });
  return toReturn(updated);
}

/** Puts the units back on the shelf. When every item is refunded, the order is RETURNED. */
async function restockAndClose(tx: Prisma.TransactionClient, ret: Row, actor: Actor) {
  const item = await tx.orderItem.findUniqueOrThrow({ where: { id: ret.orderItemId } });
  if (item.variantId) {
    await tx.inventory.updateMany({
      where: { variantId: item.variantId },
      data: { quantity: { increment: ret.quantity } },
    });
  }
  const order = await tx.order.findUniqueOrThrow({
    where: { id: ret.orderId },
    include: { items: { include: { returns: { where: { status: 'REFUNDED' } } } } },
  });
  const allBack = order.items.every(
    (i) => i.returns.reduce((sum, r) => sum + r.quantity, 0) >= i.quantity,
  );
  if (allBack && order.status !== 'RETURNED') {
    await tx.order.update({
      where: { id: order.id },
      data: {
        status: 'RETURNED',
        events: {
          create: {
            fromStatus: order.status,
            toStatus: 'RETURNED',
            note: 'Every item was refunded',
            actorId: actor.adminId,
          },
        },
      },
    });
  }
}
