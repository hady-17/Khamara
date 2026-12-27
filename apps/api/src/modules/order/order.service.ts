import { type Prisma, prisma } from '@abaya/db';
import {
  ORDER_STATUSES,
  canTransition,
  isCancellable,
  paginationMeta,
  type AdminOrder,
  type Dashboard,
  type Order,
  type OrderListQuery,
  type OrderStatus,
  type Paginated,
  type cancelOrderSchema,
  type updateOrderStatusSchema,
} from '@abaya/shared';
import type { z } from 'zod';
import { recordAudit, type Actor } from '../../lib/audit';
import { HttpError } from '../../lib/http-error';
import { awardOrderPoints } from '../loyalty/loyalty.service';
import { dashboardWindow, fillDays } from './dashboard-days';
import { adminOrderInclude, orderInclude, toAdminOrder, toOrder } from './order.mapper';

// ---------- Customer ----------

export async function listMyOrders(
  userId: string,
  { page, pageSize }: { page: number; pageSize: number },
): Promise<Paginated<Order>> {
  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where: { userId },
      include: orderInclude,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.order.count({ where: { userId } }),
  ]);
  return { data: orders.map(toOrder), meta: paginationMeta(page, pageSize, total) };
}

export async function getMyOrder(userId: string, id: string): Promise<Order> {
  const order = await prisma.order.findFirst({ where: { id, userId }, include: orderInclude });
  if (!order) throw HttpError.notFound();
  return toOrder(order);
}

// ---------- Admin ----------

export async function listOrders({
  page,
  pageSize,
  status,
  q,
}: OrderListQuery): Promise<Paginated<Order>> {
  const where: Prisma.OrderWhereInput = {
    ...(status && { status }),
    ...(q && {
      OR: [
        { orderNumber: { equals: parseInt(q, 10) || undefined } },
        { guestEmail: { contains: q, mode: 'insensitive' } },
        {
          addressSnapshot: {
            path: ['fullName'],
            string_contains: q,
            // Postgres JSON string_contains is case-sensitive; fullName search is best-effort.
          },
        },
        { user: { email: { contains: q, mode: 'insensitive' } } },
      ],
    }),
  };
  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      include: orderInclude,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.order.count({ where }),
  ]);
  return { data: orders.map(toOrder), meta: paginationMeta(page, pageSize, total) };
}

export async function getAdminOrder(id: string): Promise<AdminOrder> {
  const order = await prisma.order.findUnique({ where: { id }, include: adminOrderInclude });
  if (!order) throw HttpError.notFound();
  return toAdminOrder(order);
}

/** Loads the order for a status change, holding its row until the transaction ends. */
async function lockOrder(tx: Prisma.TransactionClient, id: string) {
  await tx.$queryRaw`SELECT id FROM orders WHERE id = ${id}::uuid FOR UPDATE`;
  const order = await tx.order.findUnique({ where: { id }, include: { items: true } });
  if (!order) throw HttpError.notFound();
  return order;
}

export async function updateOrderStatus(
  id: string,
  { status, note }: z.infer<typeof updateOrderStatusSchema>,
  actor: Actor,
): Promise<AdminOrder> {
  const updated = await prisma.$transaction(async (tx) => {
    const order = await lockOrder(tx, id);
    if (order.status === status) {
      throw new HttpError(409, 'NO_CHANGE', 'The order is already in that status');
    }
    if (!canTransition(order.status, status)) {
      throw new HttpError(
        409,
        'BAD_TRANSITION',
        `A ${order.status.toLowerCase()} order can't become ${status.toLowerCase()}`,
      );
    }
    const result = await tx.order.update({
      where: { id },
      data: {
        status,
        events: {
          create: {
            fromStatus: order.status,
            toStatus: status,
            note: note ?? null,
            actorId: actor.adminId,
          },
        },
      },
      include: adminOrderInclude,
    });
    await recordAudit(tx, actor, {
      action: 'order.status',
      entity: 'order',
      entityId: id,
      before: { status: order.status },
      after: { status },
    });
    if (status === 'DELIVERED') await awardOrderPoints(tx, order);
    return result;
  });
  return toAdminOrder(updated);
}

/** Cancels the order and restores each item's stock. Only before it is delivered. */
export async function cancelOrder(
  id: string,
  { reason }: z.infer<typeof cancelOrderSchema>,
  actor: Actor,
): Promise<AdminOrder> {
  const updated = await prisma.$transaction(async (tx) => {
    const order = await lockOrder(tx, id);
    if (order.status === 'CANCELLED') {
      throw new HttpError(409, 'ORDER_NOT_CANCELLABLE', 'Order is already cancelled');
    }
    if (!isCancellable(order.status)) {
      throw new HttpError(
        409,
        'ORDER_NOT_CANCELLABLE',
        `A ${order.status.toLowerCase()} order can't be cancelled`,
      );
    }
    for (const item of order.items) {
      if (item.variantId) {
        await tx.inventory.updateMany({
          where: { variantId: item.variantId },
          data: { quantity: { increment: item.quantity } },
        });
      }
    }
    const result = await tx.order.update({
      where: { id },
      data: {
        status: 'CANCELLED',
        cancelReason: reason,
        events: {
          create: {
            fromStatus: order.status,
            toStatus: 'CANCELLED',
            note: reason,
            actorId: actor.adminId,
          },
        },
      },
      include: adminOrderInclude,
    });
    await recordAudit(tx, actor, {
      action: 'order.cancel',
      entity: 'order',
      entityId: id,
      before: { status: order.status },
      after: { status: 'CANCELLED', cancelReason: reason },
    });
    return result;
  });
  return toAdminOrder(updated);
}

// ---------- Dashboard ----------

export async function getDashboard(): Promise<Dashboard> {
  const now = new Date();
  // The chart's 30 days (today included), and the 30 before them to compare with.
  const { start, previousStart } = dashboardWindow(now);

  const excluded: OrderStatus[] = ['CANCELLED', 'RETURNED'];

  const [daySales, prevSales, rawCounts, recent] = await Promise.all([
    prisma.$queryRaw<{ date: string; sales: bigint; orders: bigint }[]>`
      SELECT
        to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS date,
        SUM(total)::bigint AS sales,
        COUNT(*)::bigint AS orders
      FROM orders
      WHERE status <> ALL(${excluded}::"OrderStatus"[])
        AND created_at >= ${start}
      GROUP BY date
      ORDER BY date`,

    prisma.$queryRaw<{ total: bigint }[]>`
      SELECT COALESCE(SUM(total), 0)::bigint AS total
      FROM orders
      WHERE status <> ALL(${excluded}::"OrderStatus"[])
        AND created_at >= ${previousStart}
        AND created_at < ${start}`,

    prisma.order.groupBy({ by: ['status'], _count: { id: true } }),

    prisma.order.findMany({
      include: orderInclude,
      orderBy: { createdAt: 'desc' },
      take: 10,
    }),
  ]);

  const statusCounts = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0])) as Record<
    OrderStatus,
    number
  >;
  for (const row of rawCounts) statusCounts[row.status] = row._count.id;

  return {
    days: fillDays(
      daySales.map((r) => ({ date: r.date, sales: Number(r.sales), orders: Number(r.orders) })),
      now,
    ),
    previousSales: Number(prevSales[0]?.total ?? 0),
    statusCounts,
    recentOrders: recent.map(toOrder),
  };
}
