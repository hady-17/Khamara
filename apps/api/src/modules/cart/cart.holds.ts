import { Prisma, prisma } from '@abaya/db';

/**
 * Stock held for carts. inventory.reserved_quantity always equals the total of
 * the cart items that hold that variant (hold_expires_at is set), so every
 * function here must run in the same transaction as the matching cart_items change.
 */

/** Holds units if enough are free. One atomic UPDATE, so two carts can't take the last one. */
export async function reserve(
  tx: Prisma.TransactionClient,
  variantId: string,
  units: number,
): Promise<boolean> {
  const updated = await tx.$executeRaw`
    UPDATE inventory SET reserved_quantity = reserved_quantity + ${units}, updated_at = now()
    WHERE variant_id = ${variantId}::uuid AND warehouse = 'main'
      AND quantity - reserved_quantity >= ${units}`;
  return updated > 0;
}

/** Whether this many units are free (not held by any cart), without taking them. */
export async function isFree(
  tx: Prisma.TransactionClient,
  variantId: string,
  units: number,
): Promise<boolean> {
  const [row] = await tx.$queryRaw<{ free: boolean }[]>`
    SELECT quantity - reserved_quantity >= ${units} AS free FROM inventory
    WHERE variant_id = ${variantId}::uuid AND warehouse = 'main'`;
  return row?.free ?? false;
}

export async function release(
  tx: Prisma.TransactionClient,
  variantId: string,
  units: number,
): Promise<void> {
  await tx.$executeRaw`
    UPDATE inventory SET reserved_quantity = GREATEST(0, reserved_quantity - ${units}), updated_at = now()
    WHERE variant_id = ${variantId}::uuid AND warehouse = 'main'`;
}

/** Takes ordered units off the shelf: from the cart's own hold, or from free stock if it has none. */
export async function takeStock(
  tx: Prisma.TransactionClient,
  variantId: string,
  units: number,
  isHeld: boolean,
): Promise<boolean> {
  const updated = isHeld
    ? await tx.$executeRaw`
        UPDATE inventory SET quantity = quantity - ${units},
          reserved_quantity = reserved_quantity - ${units}, updated_at = now()
        WHERE variant_id = ${variantId}::uuid AND warehouse = 'main'
          AND reserved_quantity >= ${units} AND quantity >= ${units}`
    : await tx.$executeRaw`
        UPDATE inventory SET quantity = quantity - ${units}, updated_at = now()
        WHERE variant_id = ${variantId}::uuid AND warehouse = 'main'
          AND quantity - reserved_quantity >= ${units}`;
  return updated > 0;
}

const END_HOLDS = Prisma.sql`UPDATE cart_items SET hold_expires_at = NULL, updated_at = now()`;

/** Brings a cart up to date: ends holds that ran out, removes items that went off sale. */
export async function refreshCart(cartId: string): Promise<void> {
  await freeStock(
    Prisma.sql`
      SELECT id, variant_id, quantity, hold_expires_at FROM cart_items
      WHERE cart_id = ${cartId}::uuid AND hold_expires_at <= now()
      ORDER BY id FOR UPDATE`,
    END_HOLDS,
  );
  await freeStock(
    Prisma.sql`
      SELECT ci.id, ci.variant_id, ci.quantity, ci.hold_expires_at FROM cart_items ci
      JOIN variants v ON v.id = ci.variant_id
      JOIN products p ON p.id = v.product_id
      WHERE ci.cart_id = ${cartId}::uuid AND NOT (v.is_active AND p.is_active)
      ORDER BY ci.id FOR UPDATE OF ci`,
    Prisma.sql`DELETE FROM cart_items`,
  );
}

export const endExpiredHoldsOn = (variantId: string) =>
  freeStock(
    Prisma.sql`
      SELECT id, variant_id, quantity, hold_expires_at FROM cart_items
      WHERE variant_id = ${variantId}::uuid AND hold_expires_at <= now()
      ORDER BY id FOR UPDATE`,
    END_HOLDS,
  );

/** One batch across all carts. SKIP LOCKED lets several API instances do this at once. */
export const endExpiredHolds = (limit: number) =>
  freeStock(
    Prisma.sql`
      SELECT id, variant_id, quantity, hold_expires_at FROM cart_items
      WHERE hold_expires_at <= now()
      ORDER BY hold_expires_at LIMIT ${limit} FOR UPDATE SKIP LOCKED`,
    END_HOLDS,
  );

/**
 * Applies a change to the selected items and frees the stock they held, in a
 * single statement. The quantities come from the rows as locked, so a change made
 * a moment earlier is counted. Inventory rows are locked in variant order, like in
 * mergeGuestCart, so they can't deadlock. Returns how many items changed.
 */
async function freeStock(selection: Prisma.Sql, change: Prisma.Sql): Promise<number> {
  const [result] = await prisma.$queryRaw<{ changed: number }[]>`
    WITH selected AS (${selection}),
    held AS (
      SELECT variant_id, sum(quantity)::int AS units FROM selected
      WHERE hold_expires_at IS NOT NULL
      GROUP BY variant_id
    ),
    changed AS (${change} WHERE id IN (SELECT id FROM selected) RETURNING id),
    locked AS (
      SELECT i.id, h.units FROM inventory i
      JOIN held h ON h.variant_id = i.variant_id
      WHERE i.warehouse = 'main'
      ORDER BY i.variant_id FOR UPDATE OF i
    ),
    freed AS (
      UPDATE inventory i
      SET reserved_quantity = GREATEST(0, i.reserved_quantity - l.units), updated_at = now()
      FROM locked l WHERE i.id = l.id
      RETURNING i.id
    )
    SELECT count(*)::int AS changed FROM changed`;
  return result?.changed ?? 0;
}
