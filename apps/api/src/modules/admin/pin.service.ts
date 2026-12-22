import type { setPinSchema } from '@abaya/shared';
import { prisma } from '@abaya/db';
import type { z } from 'zod';
import { recordAudit, type Actor } from '../../lib/audit';
import { HttpError } from '../../lib/http-error';
import { hashPin, verifyPin } from '../../lib/pin';

/**
 * Sets the admin's PIN, or changes it. Changing needs the current one, so a
 * stolen session can't take over the PIN. The PIN itself is never logged.
 */
export async function setPin(
  adminId: string,
  { pin, currentPin }: z.infer<typeof setPinSchema>,
  actor: Actor,
): Promise<void> {
  const admin = await prisma.user.findUnique({
    where: { id: adminId },
    select: { pinHash: true },
  });
  if (!admin) throw HttpError.notFound();
  const changing = admin.pinHash !== null;
  if (changing) {
    if (!currentPin) throw new HttpError(403, 'INVALID_PIN', 'Enter your current PIN to change it');
    await verifyPin(adminId, currentPin);
  }
  const pinHash = await hashPin(pin);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: adminId }, data: { pinHash } });
    await recordAudit(tx, actor, {
      action: changing ? 'admin.pin.change' : 'admin.pin.set',
      entity: 'user',
      entityId: adminId,
    });
  });
}
