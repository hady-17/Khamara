import { randomBytes } from 'node:crypto';
import { type Prisma, prisma } from '@abaya/db';
import { DEFAULT_CART_HOLD_MINUTES, MAX_CART_ITEM_QUANTITY, type Cart } from '@abaya/shared';
import { HttpError } from '../../lib/http-error';
import {
  availableQuantity,
  stock,
  summaryInclude,
  toProductSummary,
  toVariant,
} from '../product/product.mapper';
import { endExpiredHoldsOn, isFree, refreshCart, release, reserve } from './cart.holds';

type Tx = Prisma.TransactionClient;

/** A signed-in customer, or a guest with their session id (null if they don't have one yet). */
export type CartOwner = { userId: string } | { sessionId: string | null };

/** How long an untouched cart is kept. Stock holds are much shorter. */
const CART_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;

export async function getCart(owner: CartOwner): Promise<Cart> {
  const cart = await findCart(owner);
  if (!cart) return EMPTY_CART;
  await refreshCart(cart.id);
  return loadCart(prisma, cart.id);
}

/**
 * Adds units to the cart. A customer's item holds its whole quantity; a guest's holds none
 * (see isGuest), but only what is free can be added. Creates the cart if needed.
 */
export async function addItem(
  owner: CartOwner,
  variantId: string,
  quantity: number,
): Promise<Cart> {
  const existing = await findCart(owner);
  if (existing) await refreshCart(existing.id);

  return retryAfterFreeingStock(variantId, () =>
    prisma.$transaction(async (tx) => {
      const variant = await tx.variant.findFirst({
        where: { id: variantId, isActive: true, product: { isActive: true } },
        select: { id: true },
      });
      if (!variant) throw HttpError.notFound('Product not found');

      const cartId = await openCart(tx, owner, existing?.id);
      const item = await tx.cartItem.findUnique({
        where: { cartId_variantId: { cartId, variantId } },
      });
      const next = (item?.quantity ?? 0) + quantity;
      if (next > MAX_CART_ITEM_QUANTITY) {
        throw new HttpError(
          409,
          'CART_LIMIT',
          `You can buy up to ${MAX_CART_ITEM_QUANTITY} of each item`,
          { max: MAX_CART_ITEM_QUANTITY, inCart: item?.quantity ?? 0 },
        );
      }

      if (isGuest(owner)) await keepUnheld(tx, variantId, item, next);
      else await hold(tx, variantId, next - heldUnits(item));
      const data = { quantity: next, holdExpiresAt: await holdExpiryFor(tx, owner) };
      if (item) await tx.cartItem.update({ where: { id: item.id }, data });
      else await tx.cartItem.create({ data: { ...data, cartId, variantId } });
      return loadCart(tx, cartId);
    }),
  );
}

/** Sets an item's quantity and, for a customer, holds it, also if its earlier hold had ended. */
export async function updateItem(
  owner: CartOwner,
  itemId: string,
  quantity: number,
): Promise<Cart> {
  const { cart, variantId } = await requireItem(owner, itemId);
  return retryAfterFreeingStock(variantId, () =>
    prisma.$transaction(async (tx) => {
      await lockCart(tx, cart.id);
      const item = await tx.cartItem.findFirst({ where: { id: itemId, cartId: cart.id } });
      if (!item) throw itemNotFound();
      const held = heldUnits(item);
      if (isGuest(owner)) {
        await keepUnheld(tx, variantId, item, quantity);
      } else {
        if (quantity > held) await hold(tx, variantId, quantity - held);
        if (quantity < held) await release(tx, variantId, held - quantity);
      }
      await tx.cartItem.update({
        where: { id: itemId },
        data: { quantity, holdExpiresAt: await holdExpiryFor(tx, owner) },
      });
      return loadCart(tx, cart.id);
    }),
  );
}

export async function removeItem(owner: CartOwner, itemId: string): Promise<Cart> {
  const { cart } = await requireItem(owner, itemId);
  return prisma.$transaction(async (tx) => {
    await lockCart(tx, cart.id);
    const item = await tx.cartItem.findFirst({ where: { id: itemId, cartId: cart.id } });
    if (!item) throw itemNotFound();
    await tx.cartItem.delete({ where: { id: itemId } });
    const held = heldUnits(item);
    if (held) await release(tx, item.variantId, held);
    return loadCart(tx, cart.id);
  });
}

/**
 * Moves a guest's items into the customer's cart after they sign in. If both
 * carts have the same item, the higher quantity is kept and the rest is freed.
 * Holds carry over and restart; items that had none still have none. Safe to repeat.
 */
export async function mergeGuestCart(userId: string, sessionId: string): Promise<Cart> {
  const owner = { userId };
  const guestCart = await findCart({ sessionId });
  if (!guestCart) return getCart(owner);
  const userCart = await findCart(owner);
  for (const cart of [guestCart, userCart]) if (cart) await refreshCart(cart.id);

  return prisma.$transaction(async (tx) => {
    const cartId = await openCart(tx, owner, userCart?.id);
    await lockCart(tx, guestCart.id);
    const holdExpiresAt = await newHoldExpiry(tx);
    const items = await tx.cartItem.findMany({
      where: { cartId: { in: [cartId, guestCart.id] } },
      orderBy: { variantId: 'asc' },
    });

    for (const guestItem of items.filter((i) => i.cartId === guestCart.id)) {
      const { variantId } = guestItem;
      const own = items.find((i) => i.cartId === cartId && i.variantId === variantId);
      if (!own) {
        await tx.cartItem.update({
          where: { id: guestItem.id },
          data: { cartId, ...(guestItem.holdExpiresAt && { holdExpiresAt }) },
        });
        continue;
      }

      let quantity = Math.max(own.quantity, guestItem.quantity);
      const held = heldUnits(own) + heldUnits(guestItem);
      if (held > quantity) await release(tx, variantId, held - quantity);
      // Only part of it is held. If the rest can't be, keep what is.
      if (held && held < quantity && !(await reserve(tx, variantId, quantity - held))) {
        quantity = held;
      }
      await tx.cartItem.delete({ where: { id: guestItem.id } });
      await tx.cartItem.update({
        where: { id: own.id },
        data: { quantity, holdExpiresAt: held ? holdExpiresAt : null },
      });
    }
    await tx.cart.deleteMany({ where: { id: guestCart.id } });
    return loadCart(tx, cartId);
  });
}

// ---------- Helpers ----------

const EMPTY_CART: Cart = { id: null, sessionId: null, items: [], itemCount: 0, subtotal: 0 };

const itemNotFound = () => HttpError.notFound('This item is no longer in the cart');
const newSessionId = () => randomBytes(32).toString('base64url');
const newCartExpiry = () => new Date(Date.now() + CART_LIFETIME_MS);

export async function findCart(owner: CartOwner, db: Tx = prisma) {
  if ('userId' in owner) return db.cart.findUnique({ where: { userId: owner.userId } });
  if (!owner.sessionId) return null;
  return db.cart.findUnique({ where: { sessionId: owner.sessionId } });
}

async function requireItem(owner: CartOwner, itemId: string) {
  const cart = await findCart(owner);
  if (!cart) throw itemNotFound();
  await refreshCart(cart.id);
  const item = await prisma.cartItem.findFirst({ where: { id: itemId, cartId: cart.id } });
  if (!item) throw itemNotFound();
  return { cart, variantId: item.variantId };
}

/** Returns the owner's cart, locked. Guests always get an id made here, never one they chose. */
async function openCart(tx: Tx, owner: CartOwner, knownId: string | undefined): Promise<string> {
  if (knownId && (await lockCart(tx, knownId))) return knownId;
  const expiresAt = newCartExpiry();
  if ('userId' in owner) {
    const { userId } = owner;
    const { id } = await tx.cart.upsert({
      where: { userId },
      create: { userId, expiresAt },
      update: { expiresAt },
    });
    await lockCart(tx, id);
    return id;
  }
  const { id } = await tx.cart.create({ data: { sessionId: newSessionId(), expiresAt } });
  return id;
}

/**
 * Makes changes to the same cart wait for each other, and keeps the expiry job
 * away from its items until this transaction ends. False if the cart is gone.
 */
export async function lockCart(tx: Tx, id: string): Promise<boolean> {
  const { count } = await tx.cart.updateMany({
    where: { id },
    data: { expiresAt: newCartExpiry() },
  });
  await tx.$queryRaw`
    SELECT id FROM cart_items WHERE cart_id = ${id}::uuid ORDER BY id FOR UPDATE`;
  return count > 0;
}

/** How much stock an item is holding: all of its quantity, or none. */
const heldUnits = (item: { quantity: number; holdExpiresAt: Date | null } | null | undefined) =>
  item?.holdExpiresAt ? item.quantity : 0;

class OutOfStock extends Error {}

async function hold(tx: Tx, variantId: string, units: number): Promise<void> {
  if (!(await reserve(tx, variantId, units))) throw new OutOfStock();
}

/**
 * Guest carts hold no stock: anyone can make one, so holding would let throwaway carts
 * make the shop look sold out. Their stock is taken at checkout, if it's still there.
 */
const isGuest = (owner: CartOwner) => !('userId' in owner);

/**
 * A guest item at its new quantity: gives back any hold it still has from before guests
 * stopped holding, and refuses more units than are free. Lowering is always allowed.
 */
async function keepUnheld(
  tx: Tx,
  variantId: string,
  item: { quantity: number; holdExpiresAt: Date | null } | null,
  quantity: number,
): Promise<void> {
  const held = heldUnits(item);
  if (held) await release(tx, variantId, held);
  if (quantity > (item?.quantity ?? 0) && !(await isFree(tx, variantId, quantity))) {
    throw new OutOfStock();
  }
}

const holdExpiryFor = async (tx: Tx, owner: CartOwner) =>
  isGuest(owner) ? null : newHoldExpiry(tx);

/**
 * If there isn't enough stock, some may only be held by carts whose time is up.
 * Frees those and tries once more, outside the failed transaction.
 */
async function retryAfterFreeingStock<T>(variantId: string, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (err) {
    if (!(err instanceof OutOfStock)) throw err;
  }
  try {
    // Retry even if this freed nothing: another request may have just freed it.
    await endExpiredHoldsOn(variantId);
    return await run();
  } catch (err) {
    if (!(err instanceof OutOfStock)) throw err;
  }
  const inventory = await prisma.inventory.findMany({ where: { variantId }, ...stock });
  const available = availableQuantity(inventory);
  throw new HttpError(
    409,
    'OUT_OF_STOCK',
    available ? `Only ${available} left` : 'This item is sold out',
    { available },
  );
}

async function newHoldExpiry(tx: Tx): Promise<Date> {
  const config = await tx.storeConfig.findUnique({ where: { id: 1 } });
  const minutes = config?.cartHoldMinutes ?? DEFAULT_CART_HOLD_MINUTES;
  return new Date(Date.now() + minutes * 60_000);
}

async function loadCart(tx: Tx, id: string): Promise<Cart> {
  const cart = await tx.cart.findUnique({
    where: { id },
    include: {
      items: {
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        include: {
          variant: { include: { inventory: stock, product: { include: summaryInclude } } },
        },
      },
    },
  });
  if (!cart) return EMPTY_CART;

  const items = cart.items.map(({ variant, ...item }) => {
    const unitPrice = variant.priceOverride ?? variant.product.basePrice;
    return {
      id: item.id,
      quantity: item.quantity,
      unitPrice,
      lineTotal: unitPrice * item.quantity,
      holdExpiresAt: item.holdExpiresAt?.toISOString() ?? null,
      variant: toVariant(variant),
      product: toProductSummary(variant.product),
    };
  });
  return {
    id: cart.id,
    sessionId: cart.sessionId,
    items,
    itemCount: items.reduce((sum, i) => sum + i.quantity, 0),
    subtotal: items.reduce((sum, i) => sum + i.lineTotal, 0),
  };
}
