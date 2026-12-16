import type { CategoryNode } from '@abaya/shared';

// Same slugs and names as packages/db/prisma/seed.ts
const ABAYAS_ID = 'c0000000-0000-4000-8000-000000000001';

const child = (n: number, slug: string, nameEn: string, nameAr: string): CategoryNode => ({
  id: `c0000000-0000-4000-8000-00000000000${n}`,
  slug,
  nameEn,
  nameAr,
  parentId: ABAYAS_ID,
  sortOrder: n - 2,
  children: [],
});

export const categories: CategoryNode[] = [
  {
    id: ABAYAS_ID,
    slug: 'abayas',
    nameEn: 'Abayas',
    nameAr: 'عبايات',
    parentId: null,
    sortOrder: 0,
    children: [
      child(2, 'everyday', 'Everyday', 'يومية'),
      child(3, 'occasion', 'Occasion', 'مناسبات'),
      child(4, 'open-abayas', 'Open Abayas', 'عبايات مفتوحة'),
    ],
  },
  {
    id: 'c0000000-0000-4000-8000-000000000005',
    slug: 'hijabs',
    nameEn: 'Hijabs',
    nameAr: 'حجابات',
    parentId: null,
    sortOrder: 1,
    children: [],
  },
];
