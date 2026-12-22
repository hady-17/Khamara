import { type Prisma, prisma } from '@abaya/db';
import type { LoyaltyCard, adjustPointsSchema } from '@abaya/shared';
import { randomInt } from 'node:crypto';
import type { z } from 'zod';
import { recordAudit, type Actor } from '../../lib/audit';
import { HttpError } from '../../lib/http-error';
import { verifyPin } from '../../lib/pin';

const cardInclude = {
  transactions: { orderBy: { createdAt: 'desc' }, take: 100 },
} satisfies Prisma.LoyaltyCardInclude;
type CardRow = Prisma.LoyaltyCardGetPayload<{ include: typeof cardInclude }>;

const toCard = (card: CardRow): LoyaltyCard => ({
  id: card.id,
  cardNumber: card.cardNumber,
  pointsBalance: card.pointsBalance,
  transactions: card.transactions.map((t) => ({
    id: t.id,
    points: t.points,
    type: t.type,
    note: t.note,
    createdAt: t.createdAt.toISOString(),
  })),
});

/** Every customer has a card; it's made the first time anyone looks. */
async function ensureCard(userId: string): Promise<CardRow> {
  const existing = await prisma.loyaltyCard.findUnique({ where: { userId }, include: cardInclude });
  if (existing) return existing;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await prisma.loyaltyCard.create({
        data: { userId, cardNumber: String(randomInt(1e7, 1e8)) },
        include: cardInclude,
      });
    } catch (err) {
      // A parallel request made it, or the number is taken: look again, or draw another.
      const found = await prisma.loyaltyCard.findUnique({
        where: { userId },
        include: cardInclude,
      });
      if (found) return found;
      if (attempt === 4) throw err;
    }
  }
  throw new Error('unreachable');
}

export async function getCard(userId: string): Promise<LoyaltyCard> {
  return toCard(await ensureCard(userId));
}

export async function adjustPoints(
  userId: string,
  { points, note, pin }: z.infer<typeof adjustPointsSchema>,
  actor: Actor,
): Promise<LoyaltyCard> {
  await verifyPin(actor.adminId, pin);
  const user = await prisma.user.findFirst({ where: { id: userId, roleGroupId: null } });
  if (!user) throw HttpError.notFound();
  const card = await ensureCard(userId);

  await prisma.$transaction(async (tx) => {
    // The balance can't go below zero, even with two adjustments at once.
    const changed = await tx.loyaltyCard.updateMany({
      where: { id: card.id, pointsBalance: { gte: points < 0 ? -points : 0 } },
      data: { pointsBalance: { increment: points } },
    });
    if (!changed.count)
      throw new HttpError(409, 'NOT_ENOUGH_POINTS', 'Not enough points to remove');
    await tx.loyaltyTx.create({
      data: { loyaltyCardId: card.id, points, type: 'MANUAL', note, adminId: actor.adminId },
    });
    await recordAudit(tx, actor, {
      action: 'loyalty.adjust',
      entity: 'user',
      entityId: userId,
      before: { pointsBalance: card.pointsBalance },
      after: { pointsBalance: card.pointsBalance + points, note },
    });
  });
  return getCard(userId);
}

/**
 * Points for a delivered order: `loyaltyPointsPerUsd` for every whole USD of items,
 * shipping excluded. Credited once per order, in the same transaction as the status change.
 */
export async function awardOrderPoints(
  tx: Prisma.TransactionClient,
  order: { id: string; orderNumber: number; userId: string | null; subtotal: number },
): Promise<void> {
  if (!order.userId) return;
  const config = await tx.storeConfig.findUnique({ where: { id: 1 } });
  const points = Math.floor(order.subtotal / 100) * (config?.loyaltyPointsPerUsd ?? 1);
  if (points <= 0) return;

  let card = await tx.loyaltyCard.findUnique({ where: { userId: order.userId } });
  for (let attempt = 0; !card && attempt < 5; attempt++) {
    // Skips the insert instead of failing if another request made the card or the number is taken.
    await tx.loyaltyCard.createMany({
      data: [{ userId: order.userId, cardNumber: String(randomInt(1e7, 1e8)) }],
      skipDuplicates: true,
    });
    card = await tx.loyaltyCard.findUnique({ where: { userId: order.userId } });
  }
  if (!card) throw new HttpError(500, 'CARD_FAILED', 'Could not create a loyalty card');

  const done = await tx.loyaltyTx.findFirst({
    where: { loyaltyCardId: card.id, orderId: order.id, type: 'EARN' },
    select: { id: true },
  });
  if (done) return;
  await tx.loyaltyCard.update({
    where: { id: card.id },
    data: { pointsBalance: { increment: points } },
  });
  await tx.loyaltyTx.create({
    data: {
      loyaltyCardId: card.id,
      points,
      type: 'EARN',
      orderId: order.id,
      note: `Order #${order.orderNumber}`,
    },
  });
}
