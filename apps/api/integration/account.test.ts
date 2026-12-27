/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment -- the responses are checked by the assertions */
import { beforeEach, describe, expect, it } from 'vitest';
import { api, customerBuys, enabled, ids, prisma, seed, stock, useApi, type Seed } from './harness';

describe.skipIf(!enabled)('a customer and their account', () => {
  useApi();
  let s: Seed;
  beforeEach(async () => {
    s = await seed();
  });

  const add = (body: object, as = ids.sara) => api('POST', '/account/addresses', { as, body });
  const home = { label: 'Home', line1: 'Hamra', city: 'Beirut', region: 'Beirut' };
  const defaults = (userId = ids.sara) =>
    prisma.address.count({ where: { userId, isDefault: true } });

  it('always has exactly one default address, even when five are made at once', async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, (_, i) => add({ ...home, label: `A${i}`, isDefault: true })),
    );
    expect(results.every((r) => r.status === 201)).toBe(true);
    expect(await defaults()).toBe(1);
  });

  it('the first address is the default; deleting it hands the role to the oldest left', async () => {
    const first = (await add(home)).data;
    const second = (await add({ ...home, label: 'Work' })).data;
    expect([first.isDefault, second.isDefault]).toEqual([true, false]);
    await api('DELETE', `/account/addresses/${first.id}`, { as: ids.sara });
    expect((await prisma.address.findUniqueOrThrow({ where: { id: second.id } })).isDefault).toBe(
      true,
    );
  });

  it('allows twenty addresses and no more', async () => {
    for (let i = 0; i < 20; i++) await add({ ...home, label: `A${i}` });
    const extra = await add({ ...home, label: 'Extra' });
    expect([extra.status, extra.code]).toEqual([409, 'TOO_MANY_ADDRESSES']);
  });

  it('nobody can see or change another customer’s addresses or orders', async () => {
    const mine = (await add(home)).data;
    const order = await customerBuys(ids.sara, [{ variantId: s.red.id, quantity: 1 }]);
    expect(
      (await api('PATCH', `/account/addresses/${mine.id}`, { as: ids.lina, body: { city: 'X' } }))
        .status,
    ).toBe(404);
    expect((await api('DELETE', `/account/addresses/${mine.id}`, { as: ids.lina })).status).toBe(
      404,
    );
    expect((await api('GET', `/account/orders/${order.data.id}`, { as: ids.lina })).status).toBe(
      404,
    );
    expect((await api('GET', '/account/orders', { as: ids.lina })).body.data).toEqual([]);
    expect((await api('GET', '/account/orders', { as: ids.sara })).body.data).toHaveLength(1);
  });

  it('a phone number belongs to one account', async () => {
    const taken = await api('PATCH', '/account/profile', {
      as: ids.sara,
      body: { phone: s.lina.phone },
    });
    expect(taken.status).toBe(409);
    const ok = await api('PATCH', '/account/profile', {
      as: ids.sara,
      body: { phone: '03 555 666', fullName: 'Sara K' },
    });
    expect(ok.data).toMatchObject({ phone: '+9613555666', fullName: 'Sara K' });
  });

  it('extra fields in a profile change are ignored: a customer can not make themselves staff', async () => {
    const res = await api('PATCH', '/account/profile', {
      as: ids.sara,
      body: { fullName: 'Sara K', roleGroupId: s.owner.id, isActive: false, pinHash: 'x' },
    });
    expect(res.status).toBe(200);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: ids.sara } });
    expect([user.roleGroupId, user.isActive, user.pinHash]).toEqual([null, true, null]);
    expect((await api('GET', '/admin/dashboard', { as: ids.sara })).status).toBe(403);
  });

  it('signing in brings the guest cart along, keeping the higher quantity and holding only that', async () => {
    const guest = await api('POST', '/cart/items', { body: { variantId: s.red.id, quantity: 2 } });
    await api('POST', '/cart/items', { as: ids.sara, body: { variantId: s.red.id, quantity: 3 } });
    expect((await stock(s.red.id)).reservedQuantity).toBe(5);
    const merged = await api('POST', '/cart/merge', {
      as: ids.sara,
      body: { sessionId: guest.data.sessionId },
    });
    expect(merged.data.items).toHaveLength(1);
    expect(merged.data.items[0].quantity).toBe(3);
    expect((await stock(s.red.id)).reservedQuantity).toBe(3);
    expect(await prisma.cart.count({ where: { sessionId: guest.data.sessionId } })).toBe(0);
    // Safe to repeat.
    expect(
      (
        await api('POST', '/cart/merge', {
          as: ids.sara,
          body: { sessionId: guest.data.sessionId },
        })
      ).data.items[0].quantity,
    ).toBe(3);
  });

  it('a switched-off account is refused at once', async () => {
    await prisma.user.update({ where: { id: ids.sara }, data: { isActive: false } });
    const res = await api('GET', '/account/loyalty', { as: ids.sara });
    expect([res.status, res.code]).toEqual([403, 'ACCOUNT_DISABLED']);
  });
});
