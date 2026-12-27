import type { Prisma } from '@abaya/db';
import { bundlePricing, type AdminBundle, type Bundle } from '@abaya/shared';
import { summaryInclude, toProductSummary } from '../product/product.mapper';

/** A bundle with its products, each as a product card needs it. */
export const bundleInclude = {
  items: { include: { product: { include: summaryInclude } } },
} satisfies Prisma.BundleInclude;

type Row = Prisma.BundleGetPayload<{ include: typeof bundleInclude }>;

/** The pieces by product name, so a bundle always lists them the same way. */
function pieces(row: Row) {
  return row.items
    .map(({ quantity, product }) => ({
      quantity,
      product: toProductSummary(product),
      productIsActive: product.isActive,
    }))
    .sort(
      (a, b) =>
        a.product.nameEn.localeCompare(b.product.nameEn) || (a.product.id < b.product.id ? -1 : 1),
    );
}

const pricing = (row: Row, items: ReturnType<typeof pieces>) =>
  bundlePricing(
    items.map(({ quantity, product }) => ({ quantity, price: product.basePrice })),
    row.discountType,
    row.discountValue,
  );

const inStock = (items: ReturnType<typeof pieces>) => items.every(({ product }) => product.inStock);

export function toBundle(row: Row): Bundle {
  const items = pieces(row);
  return {
    id: row.id,
    slug: row.slug,
    nameEn: row.nameEn,
    nameAr: row.nameAr,
    discountType: row.discountType,
    discountValue: row.discountValue,
    items: items.map(({ quantity, product }) => ({ quantity, product })),
    ...pricing(row, items),
    inStock: inStock(items),
  };
}

export function toAdminBundle(row: Row): AdminBundle {
  const items = pieces(row);
  return {
    ...toBundle(row),
    items,
    isActive: row.isActive,
    isVisible: row.isActive && items.every((item) => item.productIsActive),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
