/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-call -- the responses are checked by the assertions */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  address,
  advance,
  api,
  contact,
  customerBuys,
  enabled,
  guestBuys,
  ids,
  prisma,
  seed,
  stock,
  useApi,
  type Seed,
} from './harness';

describe.skipIf(!enabled)('stock is never sold twice', () => {
  useApi();
  let s: Seed;
  beforeEach(async () => {
    s = await seed();
  });

  it('a cart holds its pieces, and checkout turns the hold into a sale', async () => {
    const add = await api('POST', '/cart/items', { body: { variantId: s.red.id, quantity: 2 } });
    expect(add.status).toBe(201);
    expect((await stock(s.red.id)).reservedQuantity).toBe(2);

    const page = await api('GET', '/products/classic');
    expect(page.data.variants.find((v: any) => v.sku === 'R56').availableQuantity).toBe(8);

    const order = await api('POST', '/checkout/guest', {
      body: { sessionId: add.data.sessionId, shippingZoneId: ids.zone, contact, address },
    });
    expect(order.status).toBe(201);
    expect(order.data.total).toBe(2 * 5000 + 300);
    expect(await stock(s.red.id)).toMatchObject({ quantity: 8, reservedQuantity: 0 });
    expect(await prisma.cart.count()).toBe(0);
  });

  it('fifteen shoppers racing for ten pieces sell exactly ten', async () => {
    const results = await Promise.all(Array.from({ length: 15 }, () => guestBuys(s.red.id)));
    const sold = results.filter((r) => r.order?.status === 201).length;
    expect(sold).toBe(10);
    expect(await stock(s.red.id)).toMatchObject({ quantity: 0, reservedQuantity: 0 });
    expect(await prisma.order.count()).toBe(10);
  });

  it('eight clicks on Place order make one order', async () => {
    const add = await api('POST', '/cart/items', { body: { variantId: s.red.id, quantity: 2 } });
    const place = () =>
      api('POST', '/checkout/guest', {
        body: { sessionId: add.data.sessionId, shippingZoneId: ids.zone, contact, address },
      });
    const results = await Promise.all(Array.from({ length: 8 }, place));
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.code === 'CART_EMPTY')).toHaveLength(7);
    expect(await prisma.order.count()).toBe(1);
    expect((await stock(s.red.id)).quantity).toBe(8);
  });

  it('the last piece can be bought once, and a second cart for it is refused', async () => {
    const first = await api('POST', '/cart/items', {
      body: { variantId: s.yellow.id, quantity: 3 },
    });
    expect(first.status).toBe(201);
    const second = await api('POST', '/cart/items', {
      body: { variantId: s.yellow.id, quantity: 1 },
    });
    expect(second.status).toBe(409);
    expect(second.code).toBe('OUT_OF_STOCK');
  });

  it('cancelling puts the pieces back, and only once, even when an item is removed at the same moment', async () => {
    const order = await customerBuys(ids.sara, [
      { variantId: s.red.id, quantity: 2 },
      { variantId: s.yellow.id, quantity: 2 },
    ]);
    expect(order.status).toBe(201);
    expect(await stock(s.red.id)).toMatchObject({ quantity: 8 });
    const yellowItem = order.data.items.find((i: any) => i.productSnapshot.sku === 'Y55');

    const [cancel, remove] = await Promise.all([
      api('POST', `/admin/orders/${order.data.id}/cancel`, {
        as: ids.admin,
        body: { reason: 'Changed mind' },
      }),
      api('DELETE', `/admin/orders/${order.data.id}/items/${yellowItem.id}`, {
        as: ids.admin,
        body: { pin: '1234' },
      }),
    ]);
    // Either order is fine, but cancelling must succeed, and removing may be refused once cancelled.
    expect(cancel.status).toBe(200);
    expect([200, 409]).toContain(remove.status);
    // Whichever came first, everything is back exactly once.
    expect((await stock(s.red.id)).quantity).toBe(10);
    expect((await stock(s.yellow.id)).quantity).toBe(3);

    const again = await api('POST', `/admin/orders/${order.data.id}/cancel`, {
      as: ids.admin,
      body: { reason: 'x' },
    });
    expect(again.status).toBe(409);
    expect((await stock(s.red.id)).quantity).toBe(10);
  });

  it('a hold that ran out is let go when the cart is next looked at', async () => {
    const add = await api('POST', '/cart/items', { body: { variantId: s.red.id, quantity: 4 } });
    await prisma.$executeRaw`UPDATE cart_items SET hold_expires_at = now() - interval '1 minute'`;
    const cart = await api('GET', '/cart', { session: add.data.sessionId });
    expect(cart.data.items[0].holdExpiresAt).toBeNull();
    expect(cart.data.items[0].quantity).toBe(4);
    expect((await stock(s.red.id)).reservedQuantity).toBe(0);
  });

  it('a shipped order keeps its pieces: ordering never changes what was sold', async () => {
    const order = await customerBuys(ids.sara, [{ variantId: s.red.id, quantity: 1 }]);
    await advance(order.data.id, ['CONFIRMED', 'PROCESSING', 'SHIPPED']);
    expect(await stock(s.red.id)).toMatchObject({ quantity: 9, reservedQuantity: 0 });
  });
});
