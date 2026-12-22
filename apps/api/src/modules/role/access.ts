import { type Prisma } from '@abaya/db';
import { hasPermission, isPermission } from '@abaya/shared';
import { HttpError } from '../../lib/http-error';

/** What this admin may do, as the database has it now (not as it was when they signed in). */
export async function permissionsOf(tx: Prisma.TransactionClient, adminId: string) {
  const admin = await tx.user.findUnique({
    where: { id: adminId },
    select: { roleGroup: { select: { permissions: true } } },
  });
  return admin?.roleGroup?.permissions ?? [];
}

/**
 * Admins can only hand out, or manage, what they hold themselves. Without this,
 * anyone who may edit roles could give themselves, or a friend, everything.
 */
export function assertHolds(held: readonly string[], wanted: readonly string[]): void {
  const missing = wanted.filter((p) => !isPermission(p) || !hasPermission(held, p));
  if (missing.length) {
    throw new HttpError(403, 'CANNOT_GRANT', 'You can only give or manage permissions you have', {
      permissions: missing,
    });
  }
}
