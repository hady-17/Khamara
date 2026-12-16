import type { LebanonRegion, ShippingZone } from '@abaya/shared';

const zone = (
  n: number,
  nameEn: string,
  nameAr: string,
  regions: LebanonRegion[],
  fee: number,
  estDays: number,
): ShippingZone => ({
  id: `a0000000-0000-4000-8000-00000000000${n}`,
  nameEn,
  nameAr,
  regions,
  fee,
  estDays,
});

// Same zones as packages/db/prisma/seed.ts. Fees are in cents.
export const shippingZones: ShippingZone[] = [
  zone(1, 'Beirut', 'بيروت', ['Beirut'], 300, 1),
  zone(2, 'Mount Lebanon', 'جبل لبنان', ['Mount Lebanon'], 400, 2),
  zone(3, 'North & Akkar', 'الشمال وعكار', ['North', 'Akkar'], 500, 3),
  zone(4, 'South & Nabatieh', 'الجنوب والنبطية', ['South', 'Nabatieh'], 500, 3),
  zone(5, 'Bekaa & Baalbek-Hermel', 'البقاع وبعلبك الهرمل', ['Bekaa', 'Baalbek-Hermel'], 500, 3),
];
