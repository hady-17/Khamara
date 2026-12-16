import type { Prisma } from '@abaya/db';
import type { Request } from 'express';
import { currentUser } from '../middleware/auth';

/** Who is making a change, recorded with every audit entry. */
export interface Actor {
  adminId: string;
  ip: string | null;
  userAgent: string | null;
  requestId: string;
}

export const actorFrom = (req: Request): Actor => ({
  adminId: currentUser(req).id,
  ip: req.ip ?? null,
  userAgent: req.get('User-Agent')?.slice(0, 500) ?? null,
  requestId: req.requestId,
});

/**
 * Writes an audit entry. Pass the transaction making the change, so there is
 * never a change without an entry or an entry without a change.
 */
export async function recordAudit(
  tx: Prisma.TransactionClient,
  actor: Actor,
  entry: {
    /** e.g. "product.update" */
    action: string;
    entity: string;
    entityId: string;
    before?: Prisma.InputJsonObject;
    after?: Prisma.InputJsonObject;
  },
): Promise<void> {
  await tx.auditLog.create({ data: { ...actor, ...entry } });
}

/** The old values of the fields a PATCH is about to change. */
export const pickChanged = (
  row: Record<string, unknown>,
  changes: object,
): Prisma.InputJsonObject =>
  Object.fromEntries(Object.keys(changes).map((key) => [key, row[key] ?? null]));
