import { type Prisma, prisma } from '@abaya/db';
import {
  DEFAULT_CURRENCY,
  addressInputSchema,
  type AddressSnapshot,
  type Order,
  type ProductSnapshot,
  type Profile,
  type checkoutSchema,
  type guestCheckoutSchema,
} from '@abaya/shared';
import type { z } from 'zod';
import { HttpError } from '../../lib/http-error';
import { endExpiredHoldsOn, takeStock } from '../cart/cart.holds';
import { findCart, lockCart, type CartOwner } from '../cart/cart.service';
import { orderInclude, toOrder } from '../order/order.mapper';
import { availableQuantity, imageOrder, stock } from '../product/product.mapper';

type Tx = Prisma.TransactionClient;

interface Checkout {
  cartOwner: CartOwner;
  userId: string | null;
  guestEmail: string | null;
  address: AddressSnapshot;
  shippingZoneId: string;
  paymentMethod: 'COD';
  notes: string | null;
  expectedTotal: number | undefined;
}

export async function checkoutCustomer(
  user: Profile,
  input: z.infer<typeof checkoutSchema>,
): Promise<Order> {
  const phone = input.contact?.phone ?? user.phone;
  if (!phone) {
    throw new HttpError(400, 'PHONE_REQUIRED', 'Add a phone number for the delivery');
  }
  const address =
    'addressId' in input ? await savedAddress(user.id, input.addressId) : input.address;
  return placeOrder({
    cartOwner: { userId: user.id },
    userId: user.id,
    guestEmail: null,
    address: { ...address, fullName: input.contact?.fullName ?? user.fullName, phone },
    shippingZoneId: input.shippingZoneId,
    paymentMethod: input.paymentMethod,
    notes: input.notes || null,
    expectedTotal: input.expectedTotal,
  });
}

export function checkoutGuest({
  sessionId,
  contact: { email, ...contact },
  address,
  ...input
}: z.infer<typeof guestCheckoutSchema>): Promise<Order> {
  return placeOrder({
    cartOwner: { sessionId },
    userId: null,
    guestEmail: email ?? null,
    address: { ...address, ...contact },
    shippingZoneId: input.shippingZoneId,
    paymentMethod: input.paymentMethod,
    notes: input.notes || null,
    expectedTotal: input.expectedTotal,
  });
}

async function savedAddress(userId: string, id: string) {
  const address = await prisma.address.findFirst({ where: { id, userId } });
  if (!address) throw HttpError.badRequest('Address not found');
  return addressInputSchema.parse(address);
}

/** Some items don't have enough free stock. */
class Shortage extends Error {
  constructor(readonly variantIds: string[]) {
    super('Not enough stock');
  }
}

/** If stock is short, some may only be held by carts whose time is up: free it and try once more. */
async function placeOrder(checkout: Checkout): Promise<Order> {
  const attempt = () => prisma.$transaction((tx) => createOrder(tx, checkout), { timeout: 15_000 });
  try {
    return await attempt();
  } catch (err) {
    if (!(err instanceof Shortage)) throw err;
    for (const id of err.variantIds) await endExpiredHoldsOn(id);
  }
  try {
    return await attempt();
  } catch (err) {
    throw err instanceof Shortage ? await outOfStock(err.variantIds) : err;
  }
}

/**
 * Turns the cart into an order. Everything happens in one transaction, so stock
 * is never taken without an order. The cart is deleted at the end: a second
 * click waits for the lock and then finds nothing to order.
 */
async function createOrder(tx: Tx, checkout: Checkout): Promise<Order> {
  const cart = await findCart(checkout.cartOwner, tx);
  if (!cart || !(await lockCart(tx, cart.id))) throw cartEmpty();
  const cartItems = await tx.cartItem.findMany({
    where: { cartId: cart.id },
    // Stock rows are locked in this order everywhere, so checkouts can't deadlock.
    orderBy: { variantId: 'asc' },
    include: { variant: { include: { product: true, images: { orderBy: imageOrder, take: 1 } } } },
  });
  if (!cartItems.length) throw cartEmpty();

  const offSale = cartItems.filter((i) => !i.variant.isActive || !i.variant.product.isActive);
  if (offSale.length) {
    throw new HttpError(409, 'ITEM_UNAVAILABLE', 'Some items are no longer sold', {
      variantIds: offSale.map((i) => i.variantId),
    });
  }

  const zone = await deliveryZone(tx, checkout);
  const covers = await coverImages(tx, [...new Set(cartItems.map((i) => i.variant.productId))]);
  const items = cartItems.map(({ variant, quantity }) => {
    const { product } = variant;
    const unitPrice = variant.priceOverride ?? product.basePrice;
    const productSnapshot: ProductSnapshot = {
      productId: product.id,
      slug: product.slug,
      nameEn: product.nameEn,
      nameAr: product.nameAr,
      sku: variant.sku,
      size: variant.size,
      color: variant.color,
      imageUrl: variant.images[0]?.url ?? covers.get(product.id) ?? null,
    };
    const lineTotal = unitPrice * quantity;
    return { variantId: variant.id, quantity, unitPrice, lineTotal, productSnapshot };
  });
  const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  const total = subtotal + zone.fee;
  if (checkout.expectedTotal !== undefined && checkout.expectedTotal !== total) {
    throw new HttpError(409, 'TOTAL_CHANGED', 'The total has changed. Please check it again', {
      subtotal,
      shippingFee: zone.fee,
      total,
    });
  }

  const short: string[] = [];
  for (const { variantId, quantity, holdExpiresAt } of cartItems) {
    // A hold past its time still counts: the stock is this cart's until it's actually released.
    const taken = await takeStock(tx, variantId, quantity, holdExpiresAt !== null);
    if (!taken) short.push(variantId);
  }
  if (short.length) throw new Shortage(short);

  const order = await tx.order.create({
    data: {
      userId: checkout.userId,
      guestEmail: checkout.guestEmail,
      currency: DEFAULT_CURRENCY,
      subtotal,
      shippingFee: zone.fee,
      total,
      shippingZoneId: zone.id,
      addressSnapshot: checkout.address,
      notes: checkout.notes,
      items: { create: items },
      payments: {
        create: { method: checkout.paymentMethod, amount: total, currency: DEFAULT_CURRENCY },
      },
      events: { create: { toStatus: 'PENDING' } },
    },
    include: orderInclude,
  });
  await tx.cart.delete({ where: { id: cart.id } });
  return toOrder(order);
}

const cartEmpty = () =>
  new HttpError(409, 'CART_EMPTY', 'The cart is empty or was already ordered');

async function deliveryZone(tx: Tx, { shippingZoneId, address }: Checkout) {
  const zone = await tx.shippingZone.findFirst({ where: { id: shippingZoneId, isActive: true } });
  if (!zone?.regions.includes(address.region)) {
    throw new HttpError(400, 'NO_DELIVERY', `This shipping zone doesn't cover ${address.region}`);
  }
  return zone;
}

/** The main photo of each product, for items without a photo of their own. */
async function coverImages(tx: Tx, productIds: string[]): Promise<Map<string, string>> {
  const images = await tx.productImage.findMany({
    where: { productId: { in: productIds } },
    orderBy: [{ productId: 'asc' }, ...imageOrder],
    distinct: ['productId'],
  });
  return new Map(images.map((i) => [i.productId, i.url]));
}

async function outOfStock(variantIds: string[]): Promise<HttpError> {
  const rows = await prisma.variant.findMany({
    where: { id: { in: variantIds } },
    select: { id: true, inventory: stock },
  });
  return new HttpError(409, 'OUT_OF_STOCK', 'Some items have just sold out', {
    items: rows.map((v) => ({ variantId: v.id, available: availableQuantity(v.inventory) })),
  });
}
