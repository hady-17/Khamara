import { type Prisma, prisma } from '@abaya/db';
import { LEBANON_REGIONS, type ShippingZone } from '@abaya/shared';

type ZoneRow = Prisma.ShippingZoneGetPayload<object>;

/** Zones customers can order to. */
export async function listActiveZones(): Promise<ShippingZone[]> {
  const zones = await prisma.shippingZone.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: 'asc' }, { nameEn: 'asc' }],
  });
  return zones.map(toShippingZone);
}

const toShippingZone = (zone: ZoneRow): ShippingZone => ({
  id: zone.id,
  nameEn: zone.nameEn,
  nameAr: zone.nameAr,
  // The column is free text[]; only known governorates are passed on.
  regions: LEBANON_REGIONS.filter((region) => zone.regions.includes(region)),
  fee: zone.fee,
  estDays: zone.estDays,
});
