/**
 * Seed data for development. Safe to re-run: every write is an upsert.
 * Run with `npm run db:seed` from the repo root.
 *
 * Admin users aren't seeded: a User row's id must match a Supabase Auth user,
 * so the Owner account is linked on first sign-in (see documentation §8).
 */
import { OWNER_ROLE, type LebanonRegion } from '@abaya/shared';
import { prisma } from '../src/index';

const usd = (dollars: number) => Math.round(dollars * 100);

async function seedStoreConfig() {
  await prisma.storeConfig.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
}

async function seedOwnerRole() {
  await prisma.roleGroup.upsert({
    where: { name: OWNER_ROLE.name },
    update: { permissions: [...OWNER_ROLE.permissions], isSystem: true },
    create: { name: OWNER_ROLE.name, permissions: [...OWNER_ROLE.permissions], isSystem: true },
  });
}

const SHIPPING_ZONES: {
  id: string;
  nameEn: string;
  nameAr: string;
  regions: LebanonRegion[];
  fee: number;
  estDays: number;
}[] = [
  {
    id: 'a0000000-0000-4000-8000-000000000001',
    nameEn: 'Beirut',
    nameAr: 'بيروت',
    regions: ['Beirut'],
    fee: usd(3),
    estDays: 1,
  },
  {
    id: 'a0000000-0000-4000-8000-000000000002',
    nameEn: 'Mount Lebanon',
    nameAr: 'جبل لبنان',
    regions: ['Mount Lebanon'],
    fee: usd(4),
    estDays: 2,
  },
  {
    id: 'a0000000-0000-4000-8000-000000000003',
    nameEn: 'North & Akkar',
    nameAr: 'الشمال وعكار',
    regions: ['North', 'Akkar'],
    fee: usd(5),
    estDays: 3,
  },
  {
    id: 'a0000000-0000-4000-8000-000000000004',
    nameEn: 'South & Nabatieh',
    nameAr: 'الجنوب والنبطية',
    regions: ['South', 'Nabatieh'],
    fee: usd(5),
    estDays: 3,
  },
  {
    id: 'a0000000-0000-4000-8000-000000000005',
    nameEn: 'Bekaa & Baalbek-Hermel',
    nameAr: 'البقاع وبعلبك الهرمل',
    regions: ['Bekaa', 'Baalbek-Hermel'],
    fee: usd(5),
    estDays: 3,
  },
];

async function seedShippingZones() {
  for (const [sortOrder, { id, ...zone }] of SHIPPING_ZONES.entries()) {
    await prisma.shippingZone.upsert({
      where: { id },
      update: { ...zone, sortOrder },
      create: { id, ...zone, sortOrder },
    });
  }
}

async function seedCategories() {
  const abayas = await prisma.category.upsert({
    where: { slug: 'abayas' },
    update: {},
    create: { slug: 'abayas', nameEn: 'Abayas', nameAr: 'عبايات', sortOrder: 0 },
  });
  const children = [
    { slug: 'everyday', nameEn: 'Everyday', nameAr: 'يومية' },
    { slug: 'occasion', nameEn: 'Occasion', nameAr: 'مناسبات' },
    { slug: 'open-abayas', nameEn: 'Open Abayas', nameAr: 'عبايات مفتوحة' },
  ];
  for (const [sortOrder, c] of children.entries()) {
    await prisma.category.upsert({
      where: { slug: c.slug },
      update: {},
      create: { ...c, parentId: abayas.id, sortOrder },
    });
  }
  await prisma.category.upsert({
    where: { slug: 'hijabs' },
    update: {},
    create: { slug: 'hijabs', nameEn: 'Hijabs', nameAr: 'حجابات', sortOrder: 1 },
  });
}

const SIZES = ['52', '54', '56', '58'];

const PRODUCTS = [
  {
    slug: 'classic-black-abaya',
    category: 'everyday',
    nameEn: 'Classic Black Abaya',
    nameAr: 'عباية سوداء كلاسيكية',
    price: 45,
    colors: ['Black'],
  },
  {
    slug: 'linen-open-abaya',
    category: 'open-abayas',
    nameEn: 'Linen Open Abaya',
    nameAr: 'عباية كتان مفتوحة',
    price: 55,
    colors: ['Beige', 'Olive'],
  },
  {
    slug: 'embroidered-evening-abaya',
    category: 'occasion',
    nameEn: 'Embroidered Evening Abaya',
    nameAr: 'عباية سهرة مطرزة',
    price: 120,
    colors: ['Black', 'Navy'],
  },
  {
    slug: 'chiffon-hijab',
    category: 'hijabs',
    nameEn: 'Chiffon Hijab',
    nameAr: 'حجاب شيفون',
    price: 8,
    colors: ['Black', 'Beige', 'Rose'],
    sizes: ['One size'],
  },
];

async function seedProducts() {
  for (const p of PRODUCTS) {
    const category = await prisma.category.findUniqueOrThrow({ where: { slug: p.category } });
    const product = await prisma.product.upsert({
      where: { slug: p.slug },
      update: {},
      create: {
        slug: p.slug,
        nameEn: p.nameEn,
        nameAr: p.nameAr,
        categoryId: category.id,
        basePrice: usd(p.price),
      },
    });

    for (const color of p.colors) {
      for (const size of p.sizes ?? SIZES) {
        const sku = `${p.slug}-${color}-${size}`.toUpperCase().replace(/[^A-Z0-9]+/g, '-');
        const variant = await prisma.variant.upsert({
          where: { sku },
          update: {},
          create: { productId: product.id, sku, size, color },
        });
        await prisma.inventory.upsert({
          where: { variantId_warehouse: { variantId: variant.id, warehouse: 'main' } },
          update: {},
          create: { variantId: variant.id, quantity: 10 },
        });
      }
    }
  }
}

async function main() {
  await seedStoreConfig();
  await seedOwnerRole();
  await seedShippingZones();
  await seedCategories();
  await seedProducts();
  console.log('Seed complete');
}

main()
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
