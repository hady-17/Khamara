import { type Prisma, prisma } from '@abaya/db';
import type { StoreSettings, updateSettingsSchema } from '@abaya/shared';
import type { z } from 'zod';
import { recordAudit, type Actor } from '../../lib/audit';

type Row = Prisma.StoreConfigGetPayload<object>;

const toSettings = (row: Row): StoreSettings => ({
  storeName: row.storeName,
  cartHoldMinutes: row.cartHoldMinutes,
  loyaltyPointsPerUsd: row.loyaltyPointsPerUsd,
  defaultLocale: row.defaultLocale,
  updatedAt: row.updatedAt.toISOString(),
});

const FIELDS = ['storeName', 'cartHoldMinutes', 'loyaltyPointsPerUsd', 'defaultLocale'] as const;
const pick = (row: Row): Prisma.InputJsonObject =>
  Object.fromEntries(FIELDS.map((key) => [key, row[key]]));

/** The settings row is a singleton (id 1); it's made on first use if the seed hasn't. */
const load = (tx: Prisma.TransactionClient) =>
  tx.storeConfig.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });

export async function getSettings(): Promise<StoreSettings> {
  return toSettings(await load(prisma));
}

export async function updateSettings(
  input: z.infer<typeof updateSettingsSchema>,
  actor: Actor,
): Promise<StoreSettings> {
  const row = await prisma.$transaction(async (tx) => {
    const before = await load(tx);
    const after = await tx.storeConfig.update({ where: { id: 1 }, data: input });
    await recordAudit(tx, actor, {
      action: 'settings.update',
      entity: 'settings',
      entityId: '1',
      before: pick(before),
      after: pick(after),
    });
    return after;
  });
  return toSettings(row);
}
