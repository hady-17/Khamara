import { Prisma, prisma } from '@abaya/db';
import {
  MAX_STOCK,
  paginationMeta,
  type InventoryItem,
  type InventoryListQuery,
  type Paginated,
  type updateInventorySchema,
} from '@abaya/shared';
import type { z } from 'zod';
import { recordAudit, type Actor } from '../../lib/audit';
import { verifyPin } from '../../lib/pin';
import { HttpError } from '../../lib/http-error';
import { availableQuantity } from '../product/product.mapper';
import { findAllMatchingIds } from '../product/product.search';

/** The store has one warehouse for now; the table allows more. */
const WAREHOUSE = 'main';

const include = {
  product: { select: { id: true, slug: true, nameEn: true, nameAr: true, isActive: true } },
  inventory: { where: { warehouse: WAREHOUSE } },
} satisfies Prisma.VariantInclude;
type VariantRow = Prisma.VariantGetPayload<{ include: typeof include }>;

/** One row per variant, lowest stock first. A search lists every variant of the matching products. */
export async function listInventory({
  q,
  maxAvailable,
  page,
  pageSize,
}: InventoryListQuery): Promise<Paginated<InventoryItem>> {
  const available = Prisma.sql`GREATEST(0, COALESCE(i.quantity - i.reserved_quantity, 0))`;
  const productIds = q === undefined ? null : await findAllMatchingIds(q);
  const matches = Prisma.sql`
    FROM variants v
    LEFT JOIN inventory i ON i.variant_id = v.id AND i.warehouse = ${WAREHOUSE}
    WHERE (${productIds === null} OR v.product_id = ANY(${productIds ?? []}::uuid[]))
      AND ${available} <= ${maxAvailable ?? MAX_STOCK * 2}`;

  const [ids, [count]] = await Promise.all([
    prisma.$queryRaw<{ id: string }[]>`
      SELECT v.id ${matches}
      ORDER BY ${available}, v.sku
      LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
    prisma.$queryRaw<{ total: number }[]>`SELECT count(*)::int AS total ${matches}`,
  ]);

  const variants = await prisma.variant.findMany({
    where: { id: { in: ids.map((r) => r.id) } },
    include,
  });
  const byId = new Map(variants.map((v) => [v.id, v]));
  return {
    data: ids.flatMap(({ id }) => {
      const variant = byId.get(id);
      return variant ? [toItem(variant)] : [];
    }),
    meta: paginationMeta(page, pageSize, count?.total ?? 0),
  };
}

/**
 * Adds, removes or recounts stock, with the admin's PIN. The row stays locked until the change is
 * saved, so cart holds and orders made at the same moment wait their turn.
 */
export async function updateStock(
  variantId: string,
  { adjustment, quantity, reason }: z.infer<typeof updateInventorySchema>,
  pin: string,
  actor: Actor,
): Promise<InventoryItem> {
  await verifyPin(actor.adminId, pin);
  return prisma.$transaction(async (tx) => {
    if (!(await tx.variant.count({ where: { id: variantId } }))) {
      throw HttpError.notFound('Variant not found');
    }
    const { id } = await tx.inventory.upsert({
      where: { variantId_warehouse: { variantId, warehouse: WAREHOUSE } },
      create: { variantId, warehouse: WAREHOUSE },
      update: {},
    });
    const [row] = await tx.$queryRaw<{ quantity: number; reserved: number }[]>`
      SELECT quantity, reserved_quantity AS reserved FROM inventory
      WHERE id = ${id}::uuid FOR UPDATE`;
    if (!row) throw HttpError.notFound('Variant not found');

    const next = quantity ?? row.quantity + (adjustment ?? 0);
    if (next < 0) {
      throw HttpError.conflict(`Only ${row.quantity} in stock`, { quantity: row.quantity });
    }
    if (next > MAX_STOCK) throw HttpError.badRequest(`Stock can't go above ${MAX_STOCK}`);
    if (next < row.reserved) {
      throw HttpError.conflict(`${row.reserved} are held in customers' carts`, {
        reservedQuantity: row.reserved,
      });
    }

    await tx.inventory.update({ where: { id }, data: { quantity: next } });
    await recordAudit(tx, actor, {
      action: 'inventory.update',
      entity: 'variant',
      entityId: variantId,
      before: { quantity: row.quantity },
      after: { quantity: next, ...(reason && { reason }) },
    });
    return toItem(await tx.variant.findUniqueOrThrow({ where: { id: variantId }, include }));
  });
}

function toItem({ product, inventory, ...variant }: VariantRow): InventoryItem {
  const { isActive: productIsActive, ...productInfo } = product;
  const stock = inventory[0];
  return {
    variantId: variant.id,
    sku: variant.sku,
    size: variant.size,
    color: variant.color,
    product: productInfo,
    isActive: variant.isActive && productIsActive,
    quantity: stock?.quantity ?? 0,
    reservedQuantity: stock?.reservedQuantity ?? 0,
    availableQuantity: availableQuantity(inventory),
  };
}
