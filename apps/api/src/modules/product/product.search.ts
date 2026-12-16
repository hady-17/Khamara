import { Prisma, prisma } from '@abaya/db';

/**
 * Text search over products. Every word must appear in the product's names,
 * descriptions, category or a variant's colour/SKU.
 *
 * This scans the products table, which is fine for a catalogue of a few
 * thousand. Past that, add a pg_trgm index.
 */
function matchingProducts(q: string, { includeInactive }: { includeInactive: boolean }) {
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

  return Prisma.sql`
    SELECT p.id, p.created_at, (${matchesAll(
      Prisma.sql`concat_ws(' ', p.name_en, p.name_ar)`,
    )}) AS name_match
    FROM products p
    JOIN categories c ON c.id = p.category_id
    LEFT JOIN LATERAL (
      SELECT string_agg(concat_ws(' ', v.color, v.sku), ' ') AS text
      FROM variants v
      WHERE v.product_id = p.id AND (v.is_active OR ${includeInactive}::boolean)
    ) v ON true
    WHERE (p.is_active OR ${includeInactive}::boolean) AND ${matchesAll(
      Prisma.sql`concat_ws(' ', p.name_en, p.name_ar, p.description_en, p.description_ar, c.name_en, c.name_ar, v.text)`,
    )}`;
}

/** One page of active products, name matches first. */
export async function searchActiveProducts(q: string, skip: number, take: number) {
  const matches = matchingProducts(q, { includeInactive: false });
  const [rows, [count]] = await Promise.all([
    prisma.$queryRaw<{ id: string }[]>`
      SELECT m.id FROM (${matches}) m
      ORDER BY m.name_match DESC, m.created_at DESC, m.id
      LIMIT ${take} OFFSET ${skip}`,
    prisma.$queryRaw<{ total: number }[]>`SELECT count(*)::int AS total FROM (${matches}) m`,
  ]);
  return { ids: rows.map((r) => r.id), total: count?.total ?? 0 };
}

/** Every match, inactive products included, for combining with other admin filters. */
export async function findAllMatchingIds(q: string): Promise<string[]> {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT m.id FROM (${matchingProducts(q, { includeInactive: true })}) m`;
  return rows.map((r) => r.id);
}

const escapeLike = (text: string) => text.replace(/[\\%_]/g, '\\$&');

/**
 * Lower-cases and evens out Arabic spelling, so عبايه finds عباية and احمر finds أحمر.
 * Characters past the end of the second list (short vowels, tatweel) are dropped.
 */
const normalized = (text: Prisma.Sql) =>
  Prisma.sql`translate(lower(${text}), ${'أإآىةًٌٍَُِّْـ'}, ${'ااايه'})`;
