/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-return -- the responses are checked by the assertions */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  advance,
  api,
  customerBuys,
  enabled,
  guestBuys,
  ids,
  PIN,
  prisma,
  seed,
  stock,
  useApi,
  type Seed,
} from './harness';

describe.skipIf(!enabled)('an order from cart to refund', () => {
  useApi();
  let s: Seed;
  beforeEach(async () => {
    s = await seed();
  });

  const status = async (orderId: string) =>
    (await api('GET', `/admin/orders/${orderId}`, { as: ids.admin })).data.status;

  it('moves one step at a time, and a delivered order can not be cancelled', async () => {
    const order = await customerBuys(ids.sara, [{ variantId: s.red.id, quantity: 1 }]);
    const id = order.data.id;
    const skip = await api('PATCH', `/admin/orders/${id}/status`, {
      as: ids.admin,
      body: { status: 'SHIPPED' },
    });
    expect([skip.status, skip.code]).toEqual([409, 'BAD_TRANSITION']);
    await advance(id, ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED']);
    expect(await status(id)).toBe('DELIVERED');
    const back = await api('PATCH', `/admin/orders/${id}/status`, {
      as: ids.admin,
      body: { status: 'PENDING' },
    });
    expect(back.code).toBe('BAD_TRANSITION');
    const cancel = await api('POST', `/admin/orders/${id}/cancel`, {
      as: ids.admin,
      body: { reason: 'x' },
    });
    expect([cancel.status, cancel.code]).toEqual([409, 'ORDER_NOT_CANCELLABLE']);
  });

  it('can be edited with the PIN until it ships, and the totals follow', async () => {
    const order = await customerBuys(ids.sara, [
      { variantId: s.red.id, quantity: 2 },
      { variantId: s.yellow.id, quantity: 1 },
    ]);
    const red = order.data.items.find((i: any) => i.productSnapshot.sku === 'R56');
    const noPin = await api('PATCH', `/admin/orders/${order.data.id}/items/${red.id}`, {
      as: ids.admin,
      body: { quantity: 1 },
    });
    expect(noPin.status).toBe(400);
    const edit = await api('PATCH', `/admin/orders/${order.data.id}/items/${red.id}`, {
      as: ids.admin,
      body: { quantity: 1, pin: PIN },
    });
    expect(edit.data.total).toBe(5000 + 5000 + 300);
    expect(edit.data.subtotal).toBe(10000);
    const payment = await prisma.payment.findFirstOrThrow({ where: { orderId: order.data.id } });
    expect(payment.amount).toBe(10300);
    expect((await stock(s.red.id)).quantity).toBe(9);

    await advance(order.data.id, ['CONFIRMED', 'PROCESSING', 'SHIPPED']);
    const locked = await api('PATCH', `/admin/orders/${order.data.id}/items/${red.id}`, {
      as: ids.admin,
      body: { quantity: 2, pin: PIN },
    });
    expect(locked.code).toBe('ORDER_LOCKED');
  });

  it('delivery earns loyalty points once, on the items only; guests earn none', async () => {
    const order = await customerBuys(ids.sara, [{ variantId: s.red.id, quantity: 2 }]); // $100 of items
    await advance(order.data.id, ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED']);
    expect((await api('GET', '/account/loyalty', { as: ids.sara })).data.pointsBalance).toBe(100);
    const again = await api('PATCH', `/admin/orders/${order.data.id}/status`, {
      as: ids.admin,
      body: { status: 'DELIVERED' },
    });
    expect(again.code).toBe('NO_CHANGE');
    expect((await api('GET', '/account/loyalty', { as: ids.sara })).data.pointsBalance).toBe(100);

    const guest = await guestBuys(s.red.id);
    await advance(guest.order!.data.id, ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED']);
    expect(await prisma.loyaltyCard.count()).toBe(1);
  });

  it('points can be added by hand with the PIN, but never taken below zero', async () => {
    const add = await api('POST', `/admin/loyalty/${ids.sara}/adjust`, {
      as: ids.admin,
      body: { points: 50, note: 'Goodwill', pin: PIN },
    });
    expect(add.data.pointsBalance).toBe(50);
    const tooMany = await api('POST', `/admin/loyalty/${ids.sara}/adjust`, {
      as: ids.admin,
      body: { points: -51, note: 'x', pin: PIN },
    });
    expect(tooMany.code).toBe('NOT_ENOUGH_POINTS');
    const wrong = await api('POST', `/admin/loyalty/${ids.sara}/adjust`, {
      as: ids.admin,
      body: { points: 5, note: 'x', pin: '9999' },
    });
    expect(wrong.code).toBe('INVALID_PIN');
    expect((await api('GET', '/account/loyalty', { as: ids.sara })).data.pointsBalance).toBe(50);
  });

  describe('returns', () => {
    async function delivered() {
      const order = await customerBuys(ids.sara, [
        { variantId: s.red.id, quantity: 2 },
        { variantId: s.yellow.id, quantity: 1 },
      ]);
      await advance(order.data.id, ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED']);
      return order.data;
    }
    const log = (order: any, sku: string, quantity: number) =>
      api('POST', '/admin/returns', {
        as: ids.admin,
        body: {
          orderId: order.id,
          orderItemId: order.items.find((i: any) => i.productSnapshot.sku === sku).id,
          quantity,
          reason: 'Too small',
        },
      });
    const move = (id: string, body: object) =>
      api('PATCH', `/admin/returns/${id}`, { as: ids.admin, body });

    it('only a delivered order, and never more than was bought', async () => {
      const pending = await customerBuys(ids.lina, [{ variantId: s.red.id, quantity: 1 }]);
      const early = await log(pending.data, 'R56', 1);
      expect(early.code).toBe('ORDER_NOT_DELIVERED');
      const order = await delivered();
      expect((await log(order, 'R56', 3)).code).toBe('RETURN_TOO_MANY');
      expect((await log(order, 'R56', 2)).status).toBe(201);
    });

    it('needs the PIN to approve and refund, and refunding puts the piece back', async () => {
      const order = await delivered();
      const ret = (await log(order, 'R56', 1)).data;
      expect((await move(ret.id, { status: 'REFUNDED', refundAmount: 5000, pin: PIN })).code).toBe(
        'BAD_TRANSITION',
      );
      expect((await move(ret.id, { status: 'APPROVED' })).status).toBe(400);
      expect((await move(ret.id, { status: 'APPROVED', pin: '0000' })).code).toBe('INVALID_PIN');
      expect((await move(ret.id, { status: 'APPROVED', pin: PIN })).status).toBe(200);
      expect(
        (await move(ret.id, { status: 'REFUNDED', refundAmount: 999_999, pin: PIN })).status,
      ).toBe(400);
      const before = (await stock(s.red.id)).quantity;
      expect(
        (await move(ret.id, { status: 'REFUNDED', refundAmount: 5000, pin: PIN })).status,
      ).toBe(200);
      expect((await stock(s.red.id)).quantity).toBe(before + 1);
    });

    it('two refunds at the same moment restock once', async () => {
      const order = await delivered();
      const ret = (await log(order, 'R56', 1)).data;
      await move(ret.id, { status: 'APPROVED', pin: PIN });
      const before = (await stock(s.red.id)).quantity;
      const results = await Promise.all(
        [1, 2].map(() => move(ret.id, { status: 'REFUNDED', refundAmount: 5000, pin: PIN })),
      );
      expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
      expect((await stock(s.red.id)).quantity).toBe(before + 1);
    });

    it('two returns at the same moment can not exceed what was bought', async () => {
      const order = await delivered();
      const results = await Promise.all([1, 2].map(() => log(order, 'Y55', 1)));
      expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    });

    it('a rejected return frees its pieces; the order is RETURNED once every item is refunded', async () => {
      const order = await delivered();
      const rejected = (await log(order, 'R56', 2)).data;
      await move(rejected.id, { status: 'REJECTED' });
      const redReturn = (await log(order, 'R56', 2)).data; // the rejected 2 no longer count
      const yellowReturn = (await log(order, 'Y55', 1)).data;
      for (const ret of [redReturn, yellowReturn]) {
        await move(ret.id, { status: 'APPROVED', pin: PIN });
        await move(ret.id, { status: 'REFUNDED', refundAmount: 5000, pin: PIN });
      }
      expect(await status(order.id)).toBe('RETURNED');
    });
  });
});
