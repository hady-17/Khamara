import { type Prisma, prisma } from '@abaya/db';
import {
  paginationMeta,
  type Paginated,
  type ProductDetail,
  type ProductListQuery,
  type ProductSearchQuery,
  type ProductSummary,
} from '@abaya/shared';
import { HttpError } from '../../lib/http-error';
import { getCategoryIdsWithin } from '../category/category.service';
import { detailInclude, summaryInclude, toProductDetail, toProductSummary } from './product.mapper';
import { searchActiveProducts } from './product.search';

/** Active products, optionally filtered. A category includes everything nested under it. */
export async function listProducts(query: ProductListQuery): Promise<Paginated<ProductSummary>> {
  const { page, pageSize, category } = query;
  const where: Prisma.ProductWhereInput = { isActive: true, variants: variantFilter(query) };
  // An unknown category matches nothing.
  if (category) where.categoryId = { in: (await getCategoryIdsWithin(category)) ?? [] };

  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy: orderBy(query),
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: summaryInclude,
    }),
    prisma.product.count({ where }),
  ]);

  return { data: products.map(toProductSummary), meta: paginationMeta(page, pageSize, total) };
}

export async function getProductBySlug(slug: string): Promise<ProductDetail> {
  const product = await prisma.product.findFirst({
    where: { slug, isActive: true },
    include: detailInclude,
  });
  if (!product) throw HttpError.notFound('Product not found');
  return toProductDetail(product);
}

/** Name matches come first, then the newest. */
export async function searchProducts({
  q,
  page,
  pageSize,
}: ProductSearchQuery): Promise<Paginated<ProductSummary>> {
  const { ids, total } = await searchActiveProducts(q, (page - 1) * pageSize, pageSize);
  const products = await prisma.product.findMany({
    where: { id: { in: ids } },
    include: summaryInclude,
  });
  const byId = new Map(products.map((p) => [p.id, p]));
  return {
    data: ids.flatMap((id) => {
      const product = byId.get(id);
      return product ? [toProductSummary(product)] : [];
    }),
    meta: paginationMeta(page, pageSize, total),
  };
}

/** All variant filters apply to the same variant: "Black, 56, in stock" needs a black 56 in stock. */
function variantFilter(query: ProductListQuery): Prisma.VariantListRelationFilter | undefined {
  const { size, color, minPrice, maxPrice, inStock } = query;
  const hasPrice = minPrice !== undefined || maxPrice !== undefined;
  if (!size && !color && !hasPrice && !inStock) return undefined;

  const price = { gte: minPrice, lte: maxPrice };
  return {
    some: {
      isActive: true,
      size: size && { equals: size, mode: 'insensitive' },
      color: color && { equals: color, mode: 'insensitive' },
      // The price a customer pays: the variant's own price, else the product's.
      OR: hasPrice
        ? [{ priceOverride: price }, { priceOverride: null, product: { basePrice: price } }]
        : undefined,
      inventory: inStock
        ? { some: { quantity: { gt: prisma.inventory.fields.reservedQuantity } } }
        : undefined,
    },
  };
}

function orderBy({ sort, locale }: ProductListQuery): Prisma.ProductOrderByWithRelationInput[] {
  const tieBreak = { id: 'asc' } as const; // keeps pages stable when values are equal
  switch (sort) {
    case 'price_asc':
      return [{ basePrice: 'asc' }, tieBreak];
    case 'price_desc':
      return [{ basePrice: 'desc' }, tieBreak];
    case 'name':
      return [locale === 'ar' ? { nameAr: 'asc' } : { nameEn: 'asc' }, tieBreak];
    case 'newest':
      return [{ createdAt: 'desc' }, tieBreak];
  }
}
