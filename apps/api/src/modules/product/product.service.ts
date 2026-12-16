import { Prisma, prisma } from '@abaya/db';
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

/**
 * Every word must appear in the product's names, descriptions, category or an
 * active variant's colour/SKU. Name matches come first.
 *
 * This scans the active products, which is fine for a catalogue of a few
 * thousand. Past that, add a pg_trgm index.
 */
export async function searchProducts({
  q,
  page,
  pageSize,
}: ProductSearchQuery): Promise<Paginated<ProductSummary>> {
  const patterns = q
    .split(/\s+/)
    .slice(0, 10)
    .map((word) => `%${escapeLike(word)}%`);
  const matchesAll = (text: Prisma.Sql) =>
    Prisma.join(
      patterns.map(
        (p) => Prisma.sql`${normalized(text)} LIKE ${normalized(Prisma.sql`${p}::text`)}`,
      ),
      ' AND ',
    );

  const matches = Prisma.sql`
    SELECT p.id, p.created_at, concat_ws(' ', p.name_en, p.name_ar) AS names
    FROM products p
    JOIN categories c ON c.id = p.category_id
    LEFT JOIN LATERAL (
      SELECT string_agg(concat_ws(' ', v.color, v.sku), ' ') AS text
      FROM variants v
      WHERE v.product_id = p.id AND v.is_active
    ) v ON true
    WHERE p.is_active AND ${matchesAll(
      Prisma.sql`concat_ws(' ', p.name_en, p.name_ar, p.description_en, p.description_ar, c.name_en, c.name_ar, v.text)`,
    )}`;

  const [rows, [count]] = await Promise.all([
    prisma.$queryRaw<{ id: string }[]>`
      SELECT m.id FROM (${matches}) m
      ORDER BY (${matchesAll(Prisma.sql`m.names`)}) DESC, m.created_at DESC, m.id
      LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
    prisma.$queryRaw<{ total: number }[]>`SELECT count(*)::int AS total FROM (${matches}) m`,
  ]);

  const products = await prisma.product.findMany({
    where: { id: { in: rows.map((r) => r.id) } },
    include: summaryInclude,
  });
  const byId = new Map(products.map((p) => [p.id, p]));

  return {
    data: rows.flatMap(({ id }) => {
      const product = byId.get(id);
      return product ? [toProductSummary(product)] : [];
    }),
    meta: paginationMeta(page, pageSize, count?.total ?? 0),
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

const escapeLike = (text: string) => text.replace(/[\\%_]/g, '\\$&');

/**
 * Lower-cases and evens out Arabic spelling, so عبايه finds عباية and احمر finds أحمر.
 * Characters past the end of the second list (short vowels, tatweel) are dropped.
 */
const normalized = (text: Prisma.Sql) =>
  Prisma.sql`translate(lower(${text}), ${'أإآىةًٌٍَُِّْـ'}, ${'ااايه'})`;
