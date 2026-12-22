import { type Prisma, prisma } from '@abaya/db';
import {
  DEFAULT_CURRENCY,
  type AdminOrder,
  type ProductSnapshot,
  type manualOrderSchema,
  type updateOrderItemSchema,
} from '@abaya/shared';
import type { z } from 'zod';
import { recordAudit, type Actor } from '../../lib/audit';
import { HttpError } from '../../lib/http-error';
import { verifyPin } from '../../lib/pin';
import { endExpiredHoldsOn, takeStock } from '../cart/cart.holds';
import { imageOrder } from '../product/product.mapper';
import { adminOrderInclude, toAdminOrder } from './order.mapper';

type Tx = Prisma.TransactionClient;

const EDITABLE = ['PENDING', 'CONFIRMED'];

/** Loads an order that can still be edited, with its items. */
async function editableOrder(tx: Tx, id: string) {
  // Held until the edit commits, so a status change or a second edit waits for this one.
  await tx.$queryRaw`SELECT id FROM orders WHERE id = ${id}::uuid FOR UPDATE`;
  const order = await tx.order.findUnique({ where: { id }, include: { items: true } });
  if (!order) throw HttpError.notFound();
  if (!EDITABLE.includes(order.status)) {
    throw new HttpError(409, 'ORDER_LOCKED', 'Only pending or confirmed orders can be edited');
  }
  return order;
}

/** Brings subtotal, total and the unpaid payment in line with the items. */
async function recalculate(tx: Tx, orderId: string, shippingFee: number): Promise<void> {
  const items = await tx.orderItem.findMany({ where: { orderId }, select: { lineTotal: true } });
  const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  const total = subtotal + shippingFee;
  await tx.order.update({ where: { id: orderId }, data: { subtotal, total } });
  await tx.payment.updateMany({
    where: { orderId, status: 'PENDING' },
    data: { amount: total },
  });
}

const returnStock = (tx: Tx, variantId: string | null, units: number) =>
  variantId
    ? tx.inventory.updateMany({
        where: { variantId },
        data: { quantity: { increment: units } },
      })
    : Promise.resolve();

export async function deleteOrderItem(
  orderId: string,
  itemId: string,
  pin: string,
  actor: Actor,
): Promise<AdminOrder> {
  await verifyPin(actor.adminId, pin);
  await prisma.$transaction(async (tx) => {
    const order = await editableOrder(tx, orderId);
    const item = order.items.find((i) => i.id === itemId);
    if (!item) throw HttpError.notFound();
    if (order.items.length === 1) {
      throw new HttpError(409, 'LAST_ITEM', 'An order needs at least one item. Cancel it instead');
    }
    await tx.orderItem.delete({ where: { id: itemId } });
    await returnStock(tx, item.variantId, item.quantity);
    await recalculate(tx, orderId, order.shippingFee);
    await recordAudit(tx, actor, {
      action: 'order.item.delete',
      entity: 'order',
      entityId: orderId,
      before: { itemId, quantity: item.quantity, lineTotal: item.lineTotal },
      after: { total: order.total - item.lineTotal },
    });
  });
  return reload(orderId);
}

export async function updateOrderItemQuantity(
  orderId: string,
  itemId: string,
  { quantity, pin }: z.infer<typeof updateOrderItemSchema>,
  actor: Actor,
): Promise<AdminOrder> {
  await verifyPin(actor.adminId, pin);
  // Stock may only be tied up by carts whose time is up: free it first.
  const current = await prisma.orderItem.findFirst({
    where: { id: itemId, orderId },
    select: { variantId: true },
  });
  if (current?.variantId) await endExpiredHoldsOn(current.variantId);
  await prisma.$transaction(async (tx) => {
    const order = await editableOrder(tx, orderId);
    const item = order.items.find((i) => i.id === itemId);
    if (!item) throw HttpError.notFound();
    const delta = quantity - item.quantity;
    if (delta === 0) throw new HttpError(409, 'NO_CHANGE', 'The quantity is already that');

    if (delta > 0 && item.variantId) {
      if (!(await takeStock(tx, item.variantId, delta, false))) {
        throw new HttpError(409, 'OUT_OF_STOCK', 'Not enough stock for that quantity');
      }
    } else if (delta < 0) {
      await returnStock(tx, item.variantId, -delta);
    }
    await tx.orderItem.update({
      where: { id: itemId },
      data: { quantity, lineTotal: item.unitPrice * quantity },
    });
    await recalculate(tx, orderId, order.shippingFee);
    await recordAudit(tx, actor, {
      action: 'order.item.quantity',
      entity: 'order',
      entityId: orderId,
      before: { itemId, quantity: item.quantity },
      after: { itemId, quantity },
    });
  });
  return reload(orderId);
}

async function reload(id: string): Promise<AdminOrder> {
  const order = await prisma.order.findUniqueOrThrow({ where: { id }, include: adminOrderInclude });
  return toAdminOrder(order);
}

// ---------- Manual orders ----------

export async function createManualOrder(
  input: z.infer<typeof manualOrderSchema>,
  actor: Actor,
): Promise<AdminOrder> {
  for (const variantId of new Set(input.items.map((i) => i.variantId))) {
    await endExpiredHoldsOn(variantId);
  }
  const id = await prisma.$transaction((tx) => insertManualOrder(tx, input, actor), {
    timeout: 15_000,
  });
  return reload(id);
}

async function insertManualOrder(
  tx: Tx,
  input: z.infer<typeof manualOrderSchema>,
  actor: Actor,
): Promise<string> {
  const contact = await contactFor(tx, input);

  const zone = await tx.shippingZone.findFirst({
    where: { id: input.shippingZoneId, isActive: true },
  });
  if (!zone?.regions.includes(input.address.region)) {
    throw new HttpError(
      400,
      'NO_DELIVERY',
      `This shipping zone doesn't cover ${input.address.region}`,
    );
  }

  const wanted = new Map<string, number>();
  for (const { variantId, quantity } of input.items) {
    wanted.set(variantId, (wanted.get(variantId) ?? 0) + quantity);
  }
  // Stock rows are locked in this order everywhere, so orders can't deadlock.
  const variantIds = [...wanted.keys()].sort();
  const variants = await tx.variant.findMany({
    where: { id: { in: variantIds } },
    include: { product: true, images: { orderBy: imageOrder, take: 1 } },
  });
  const byId = new Map(variants.map((v) => [v.id, v]));
  const unavailable = variantIds.filter((vid) => {
    const v = byId.get(vid);
    return !v?.isActive || !v.product.isActive;
  });
  if (unavailable.length) {
    throw new HttpError(409, 'ITEM_UNAVAILABLE', 'Some items are not sold', {
      variantIds: unavailable,
    });
  }

  const covers = await tx.productImage.findMany({
    where: { productId: { in: [...new Set(variants.map((v) => v.productId))] } },
    orderBy: [{ productId: 'asc' }, ...imageOrder],
    distinct: ['productId'],
  });
  const coverOf = new Map(covers.map((c) => [c.productId, c.url]));

  const short: string[] = [];
  const items = [];
  for (const variantId of variantIds) {
    const variant = byId.get(variantId)!;
    const quantity = wanted.get(variantId)!;
    if (!(await takeStock(tx, variantId, quantity, false))) short.push(variantId);
    const unitPrice = variant.priceOverride ?? variant.product.basePrice;
    const productSnapshot: ProductSnapshot = {
      productId: variant.product.id,
      slug: variant.product.slug,
      nameEn: variant.product.nameEn,
      nameAr: variant.product.nameAr,
      sku: variant.sku,
      size: variant.size,
      color: variant.color,
      imageUrl: variant.images[0]?.url ?? coverOf.get(variant.productId) ?? null,
    };
    items.push({
      variantId,
      quantity,
      unitPrice,
      lineTotal: unitPrice * quantity,
      productSnapshot,
    });
  }
  if (short.length)
    throw new HttpError(409, 'OUT_OF_STOCK', 'Some items are out of stock', { variantIds: short });

  const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  const total = subtotal + zone.fee;
  const order = await tx.order.create({
    data: {
      userId: contact.userId,
      guestEmail: contact.email,
      currency: DEFAULT_CURRENCY,
      subtotal,
      shippingFee: zone.fee,
      total,
      shippingZoneId: zone.id,
      addressSnapshot: {
        ...input.address,
        label: 'Home',
        line2: null,
        fullName: contact.fullName,
        phone: contact.phone,
      },
      notes: input.notes ?? null,
      items: { create: items },
      payments: { create: { method: 'COD', amount: total, currency: DEFAULT_CURRENCY } },
      events: {
        create: { toStatus: 'PENDING', note: 'Entered by the store', actorId: actor.adminId },
      },
    },
  });
  await recordAudit(tx, actor, {
    action: 'order.create',
    entity: 'order',
    entityId: order.id,
    after: { total, items: items.length },
  });
  return order.id;
}

async function contactFor(tx: Tx, input: z.infer<typeof manualOrderSchema>) {
  if (input.guest) {
    return {
      userId: null,
      email: input.guest.email ?? null,
      fullName: input.guest.fullName,
      phone: input.guest.phone,
    };
  }
  const user = await tx.user.findFirst({ where: { id: input.customerId, roleGroupId: null } });
  if (!user) throw HttpError.badRequest('Customer not found');
  if (!user.phone) throw new HttpError(400, 'PHONE_REQUIRED', 'This customer has no phone number');
  return { userId: user.id, email: null, fullName: user.fullName, phone: user.phone };
}
