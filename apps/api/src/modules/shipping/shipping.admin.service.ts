import { type Prisma, prisma } from '@abaya/db';
import {
  LEBANON_REGIONS,
  type AdminShippingZone,
  type createShippingZoneSchema,
  type updateShippingZoneSchema,
} from '@abaya/shared';
import type { z } from 'zod';
import { recordAudit, type Actor } from '../../lib/audit';
import { HttpError } from '../../lib/http-error';

type ZoneRow = Prisma.ShippingZoneGetPayload<object>;
type Tx = Prisma.TransactionClient;

const toAdminZone = (zone: ZoneRow): AdminShippingZone => ({
  id: zone.id,
  nameEn: zone.nameEn,
  nameAr: zone.nameAr,
  // The column is free text[]; only known governorates are passed on.
  regions: LEBANON_REGIONS.filter((region) => zone.regions.includes(region)),
  fee: zone.fee,
  estDays: zone.estDays,
  isActive: zone.isActive,
  sortOrder: zone.sortOrder,
});

const snapshot = (zone: ZoneRow): Prisma.InputJsonObject => ({
  nameEn: zone.nameEn,
  nameAr: zone.nameAr,
  regions: zone.regions,
  fee: zone.fee,
  estDays: zone.estDays,
  isActive: zone.isActive,
  sortOrder: zone.sortOrder,
});

/** Each region once, in the order of the country list. */
const uniqueRegions = (regions: string[]) => LEBANON_REGIONS.filter((r) => regions.includes(r));

export async function listZones(): Promise<AdminShippingZone[]> {
  const zones = await prisma.shippingZone.findMany({
    orderBy: [{ sortOrder: 'asc' }, { nameEn: 'asc' }],
  });
  return zones.map(toAdminZone);
}

export async function createZone(
  input: z.infer<typeof createShippingZoneSchema>,
  actor: Actor,
): Promise<AdminShippingZone> {
  const zone = await prisma.$transaction(async (tx) => {
    const last = await tx.shippingZone.aggregate({ _max: { sortOrder: true } });
    const row = await tx.shippingZone.create({
      data: {
        ...input,
        regions: uniqueRegions(input.regions),
        sortOrder: (last._max.sortOrder ?? -1) + 1,
      },
    });
    await recordAudit(tx, actor, {
      action: 'shipping_zone.create',
      entity: 'shipping_zone',
      entityId: row.id,
      after: snapshot(row),
    });
    return row;
  });
  return toAdminZone(zone);
}

/** Checkout needs somewhere to deliver to: the last active zone can't be turned off or removed. */
async function assertAnotherActive(tx: Tx, id: string): Promise<void> {
  // Locked, so two admins can't each switch off "the other one".
  await tx.$queryRaw`SELECT id FROM shipping_zones WHERE is_active FOR UPDATE`;
  const others = await tx.shippingZone.count({ where: { isActive: true, id: { not: id } } });
  if (!others) {
    throw new HttpError(409, 'LAST_ZONE', 'At least one shipping zone has to stay active');
  }
}

export async function updateZone(
  id: string,
  input: z.infer<typeof updateShippingZoneSchema>,
  actor: Actor,
): Promise<AdminShippingZone> {
  const zone = await prisma.$transaction(async (tx) => {
    if (input.isActive === false) await assertAnotherActive(tx, id);
    const before = await tx.shippingZone.findUnique({ where: { id } });
    if (!before) throw HttpError.notFound();
    const row = await tx.shippingZone.update({
      where: { id },
      data: { ...input, ...(input.regions && { regions: uniqueRegions(input.regions) }) },
    });
    await recordAudit(tx, actor, {
      action: 'shipping_zone.update',
      entity: 'shipping_zone',
      entityId: id,
      before: snapshot(before),
      after: snapshot(row),
    });
    return row;
  });
  return toAdminZone(zone);
}

/** Zones that orders were placed with can only be switched off: the orders keep pointing at them. */
export async function deleteZone(id: string, actor: Actor): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const zone = await tx.shippingZone.findUnique({ where: { id } });
    if (!zone) throw HttpError.notFound();
    if (zone.isActive) await assertAnotherActive(tx, id);
    if (await tx.order.count({ where: { shippingZoneId: id } })) {
      throw new HttpError(409, 'ZONE_IN_USE', 'Orders used this zone. Switch it off instead');
    }
    await tx.shippingZone.delete({ where: { id } });
    await recordAudit(tx, actor, {
      action: 'shipping_zone.delete',
      entity: 'shipping_zone',
      entityId: id,
      before: snapshot(zone),
    });
  });
}
