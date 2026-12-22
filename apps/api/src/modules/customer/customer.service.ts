import { type Prisma, prisma } from '@abaya/db';
import type { CustomerDetail, CustomerSummary } from '@abaya/shared';
import { HttpError } from '../../lib/http-error';
import { getCard } from '../loyalty/loyalty.service';
import { orderInclude, toOrder } from '../order/order.mapper';
import { getProfile } from '../user/user.service';

const NOT_SALES = ['CANCELLED', 'RETURNED'] as const;

export async function listCustomers(q?: string): Promise<CustomerSummary[]> {
  const where: Prisma.UserWhereInput = {
    roleGroupId: null,
    ...(q && {
      OR: [
        { fullName: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q } },
      ],
    }),
  };
  const users = await prisma.user.findMany({
    where,
    include: { loyaltyCard: { select: { pointsBalance: true } } },
    orderBy: { fullName: 'asc' },
    take: 500,
  });
  const ids = users.map((u) => u.id);
  const [counts, spent] = await Promise.all([
    prisma.order.groupBy({ by: ['userId'], where: { userId: { in: ids } }, _count: { id: true } }),
    prisma.order.groupBy({
      by: ['userId'],
      where: { userId: { in: ids }, status: { notIn: [...NOT_SALES] } },
      _sum: { total: true },
    }),
  ]);
  const orderCount = new Map(counts.map((c) => [c.userId, c._count.id]));
  const totalSpent = new Map(spent.map((s) => [s.userId, s._sum.total ?? 0]));

  return users.map((u) => ({
    id: u.id,
    fullName: u.fullName,
    email: u.email ?? '',
    phone: u.phone,
    orderCount: orderCount.get(u.id) ?? 0,
    totalSpent: totalSpent.get(u.id) ?? 0,
    pointsBalance: u.loyaltyCard?.pointsBalance ?? 0,
  }));
}

export async function getCustomer(id: string): Promise<CustomerDetail> {
  const user = await prisma.user.findFirst({
    where: { id, roleGroupId: null },
    select: { id: true },
  });
  if (!user) throw HttpError.notFound();
  const [profile, orders, loyalty] = await Promise.all([
    getProfile(id),
    prisma.order.findMany({
      where: { userId: id },
      include: orderInclude,
      orderBy: { createdAt: 'desc' },
    }),
    getCard(id),
  ]);
  return { profile, orders: orders.map(toOrder), loyalty };
}
