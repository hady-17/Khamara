import type { Prisma } from '@abaya/db';
import type {
  AdminProductSummary,
  ProductDetail,
  ProductImage,
  ProductSummary,
  Variant,
} from '@abaya/shared';

export const imageOrder = [
  { sortOrder: 'asc' },
  { id: 'asc' },
] satisfies Prisma.ProductImageOrderByWithRelationInput[];
export const stock = { select: { quantity: true, reservedQuantity: true } } as const;

/** What a product card needs. */
export const summaryInclude = {
  images: { orderBy: imageOrder, take: 2 },
  variants: { where: { isActive: true }, select: { isActive: true, inventory: stock } },
} satisfies Prisma.ProductInclude;

/** What the product page needs. Variants keep the order they were added in. */
export const detailInclude = {
  images: { orderBy: imageOrder },
  variants: {
    where: { isActive: true },
    orderBy: [{ createdAt: 'asc' }, { sku: 'asc' }],
    include: { inventory: stock },
  },
} satisfies Prisma.ProductInclude;

/** The admin product page also shows inactive variants. */
export const adminDetailInclude = {
  images: detailInclude.images,
  variants: {
    orderBy: detailInclude.variants.orderBy,
    include: detailInclude.variants.include,
  },
} satisfies Prisma.ProductInclude;

type SummaryRow = Prisma.ProductGetPayload<{ include: typeof summaryInclude }>;
type DetailRow = Prisma.ProductGetPayload<{ include: typeof detailInclude }>;
type StockRow = { quantity: number; reservedQuantity: number };

/** Units that can still be sold, across warehouses. */
export const availableQuantity = (inventory: StockRow[]): number =>
  inventory.reduce((sum, row) => sum + Math.max(0, row.quantity - row.reservedQuantity), 0);

export const toImage = (image: DetailRow['images'][number]): ProductImage => ({
  id: image.id,
  url: image.url,
  altEn: image.altEn,
  altAr: image.altAr,
  sortOrder: image.sortOrder,
  variantId: image.variantId,
});

export const toVariant = (variant: DetailRow['variants'][number]): Variant => ({
  id: variant.id,
  sku: variant.sku,
  size: variant.size,
  color: variant.color,
  priceOverride: variant.priceOverride,
  isActive: variant.isActive,
  availableQuantity: availableQuantity(variant.inventory),
});

export const toProductSummary = (product: SummaryRow): ProductSummary => ({
  id: product.id,
  slug: product.slug,
  nameEn: product.nameEn,
  nameAr: product.nameAr,
  basePrice: product.basePrice,
  categoryId: product.categoryId,
  images: product.images.map(toImage),
  inStock: product.variants.some((v) => v.isActive && availableQuantity(v.inventory) > 0),
});

export const toAdminProductSummary = (product: SummaryRow): AdminProductSummary => ({
  ...toProductSummary(product),
  isActive: product.isActive,
  updatedAt: product.updatedAt.toISOString(),
});

export const toProductDetail = (product: DetailRow): ProductDetail => ({
  ...toProductSummary(product),
  descriptionEn: product.descriptionEn,
  descriptionAr: product.descriptionAr,
  isActive: product.isActive,
  variants: product.variants.map(toVariant),
  createdAt: product.createdAt.toISOString(),
  updatedAt: product.updatedAt.toISOString(),
});
