/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-return -- the responses are checked by the assertions */
import { ALL_PERMISSIONS } from '@abaya/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  api,
  customerBuys,
  enabled,
  ids,
  makeUser,
  PIN,
  prisma,
  seed,
  stock,
  useApi,
  type Seed,
} from './harness';

describe.skipIf(!enabled)('changes by admins', () => {
  useApi();
  let s: Seed;
  beforeEach(async () => {
    s = await seed();
  });

  const guard = { pin: PIN, reason: 'Fixing a mistake' };
  const nameOf = async () =>
    (await prisma.product.findUniqueOrThrow({ where: { id: s.product.id } })).nameEn;
  const entries = (action: string) => prisma.auditLog.findMany({ where: { action } });

  describe('products and stock need the PIN, and a reason', () => {
    it('refuses an edit without both, or with a wrong PIN, and records nothing', async () => {
      const edit = (body: object) =>
        api('PATCH', `/admin/products/${s.product.id}`, {
          as: ids.admin,
          body: { nameEn: 'Changed', ...body },
        });
      expect((await edit({})).status).toBe(400);
      expect((await edit({ pin: PIN })).status).toBe(400);
      expect((await edit({ reason: 'A reason' })).status).toBe(400);
      expect((await edit({ ...guard, pin: '0000' })).code).toBe('INVALID_PIN');
      expect(await nameOf()).toBe('Classic');
      expect(await entries('product.update')).toHaveLength(0);
    });

    it('with both it changes, and the audit log keeps the reason but never the PIN', async () => {
      const edit = await api('PATCH', `/admin/products/${s.product.id}`, {
        as: ids.admin,
        body: { nameEn: 'Changed', ...guard },
      });
      expect(edit.status).toBe(200);
      const [entry] = await entries('product.update');
      expect(entry?.after).toMatchObject({ nameEn: 'Changed', reason: 'Fixing a mistake' });
      expect(JSON.stringify(entry)).not.toContain(PIN);
    });

    it('removing a size or a product asks the same', async () => {
      const remove = (path: string, body: object) => api('DELETE', path, { as: ids.admin, body });
      expect(
        (await remove(`/admin/products/${s.product.id}/variants/${s.yellow.id}`, { pin: PIN }))
          .status,
      ).toBe(400);
      expect(
        (await remove(`/admin/products/${s.product.id}/variants/${s.yellow.id}`, guard)).status,
      ).toBe(200);
      expect(await prisma.variant.count()).toBe(1);
      expect((await remove(`/admin/products/${s.product.id}`, guard)).status).toBe(204);
      expect(await prisma.product.count()).toBe(0);
    });

    it('adding stays free of both', async () => {
      const add = await api('POST', `/admin/products/${s.product.id}/variants`, {
        as: ids.admin,
        body: { sku: 'B58', size: '58', color: 'Black', initialStock: 7 },
      });
      expect(add.status).toBe(201);
      const created = await prisma.variant.findFirstOrThrow({ where: { sku: 'B58' } });
      expect((await stock(created.id)).quantity).toBe(7);
    });

    it('a stock count needs the PIN', async () => {
      const change = (body: object) =>
        api('PATCH', `/admin/inventory/${s.red.id}`, { as: ids.admin, body });
      expect((await change({ adjustment: 5 })).status).toBe(400);
      expect((await change({ adjustment: 5, pin: '0000' })).code).toBe('INVALID_PIN');
      expect((await stock(s.red.id)).quantity).toBe(10);
      expect((await change({ adjustment: 5, pin: PIN, reason: 'Delivery' })).status).toBe(200);
      expect((await stock(s.red.id)).quantity).toBe(15);
    });

    it('stock can not go below what is held in carts', async () => {
      await api('POST', '/cart/items', { body: { variantId: s.red.id, quantity: 4 } });
      const low = await api('PATCH', `/admin/inventory/${s.red.id}`, {
        as: ids.admin,
        body: { quantity: 3, pin: PIN },
      });
      expect(low.status).toBe(409);
      expect((await stock(s.red.id)).quantity).toBe(10);
    });
  });

  describe('delivery zones', () => {
    it('the last active zone can not be switched off or deleted', async () => {
      const off = await api('PATCH', `/admin/shipping-zones/${ids.zone}`, {
        as: ids.admin,
        body: { isActive: false },
      });
      expect([off.status, off.code]).toEqual([409, 'LAST_ZONE']);
      const del = await api('DELETE', `/admin/shipping-zones/${ids.zone}`, { as: ids.admin });
      expect(del.code).toBe('LAST_ZONE');
    });

    it('two admins switching off the last two zones at once leave one', async () => {
      const second = await api('POST', '/admin/shipping-zones', {
        as: ids.admin,
        body: { nameEn: 'South', nameAr: 'الجنوب', regions: ['South'], fee: 500, estDays: 3 },
      });
      const off = (id: string) =>
        api('PATCH', `/admin/shipping-zones/${id}`, { as: ids.admin, body: { isActive: false } });
      const results = await Promise.all([off(ids.zone), off(second.data.id)]);
      expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
      expect(await prisma.shippingZone.count({ where: { isActive: true } })).toBe(1);
    });

    it('a zone that orders used can only be switched off', async () => {
      const extra = await api('POST', '/admin/shipping-zones', {
        as: ids.admin,
        body: { nameEn: 'South', nameAr: 'الجنوب', regions: ['South'], fee: 500, estDays: 3 },
      });
      await prisma.order.create({
        data: {
          subtotal: 1,
          shippingFee: 0,
          total: 1,
          shippingZoneId: extra.data.id,
          addressSnapshot: {},
        },
      });
      const del = await api('DELETE', `/admin/shipping-zones/${extra.data.id}`, { as: ids.admin });
      expect(del.code).toBe('ZONE_IN_USE');
    });
  });

  describe('roles and admin accounts', () => {
    const grantable = ['orders:write', 'users:write', 'roles:write'];
    async function manager() {
      const role = await prisma.roleGroup.create({
        data: { name: 'Manager', permissions: grantable },
      });
      return { role, user: await makeUser('Manager', 10, role, true) };
    }

    it('nobody can give away what they do not have', async () => {
      const { user } = await manager();
      const create = (permissions: string[]) =>
        api('POST', '/admin/roles', {
          as: user.id,
          body: { name: `R-${permissions.join('-')}`, permissions, pin: PIN },
        });
      expect((await create(['products:write'])).code).toBe('CANNOT_GRANT');
      expect((await create(['orders:read'])).status).toBe(201); // write includes read
      const grant = await api('POST', '/admin/users', {
        as: user.id,
        body: { email: s.sara.email, roleId: s.owner.id, pin: PIN },
      });
      expect(grant.code).toBe('CANNOT_GRANT');
    });

    it('the built-in Owner role can not be changed or deleted; a role in use can not be deleted', async () => {
      const edit = await api('PATCH', `/admin/roles/${s.owner.id}`, {
        as: ids.admin,
        body: { name: 'Boss', pin: PIN },
      });
      expect(edit.code).toBe('ROLE_LOCKED');
      const del = await api('DELETE', `/admin/roles/${s.owner.id}`, {
        as: ids.admin,
        body: { pin: PIN },
      });
      expect(del.code).toBe('ROLE_LOCKED');
      const { role } = await manager();
      expect(
        (await api('DELETE', `/admin/roles/${role.id}`, { as: ids.admin, body: { pin: PIN } }))
          .code,
      ).toBe('ROLE_IN_USE');
    });

    it('a wrong PIN changes nothing, and nobody can change their own account', async () => {
      const wrong = await api('POST', '/admin/roles', {
        as: ids.admin,
        body: { name: 'X', permissions: ['orders:read'], pin: '0000' },
      });
      expect(wrong.code).toBe('INVALID_PIN');
      expect(await prisma.roleGroup.count()).toBe(1);
      const self = await api('PATCH', `/admin/users/${ids.admin}`, {
        as: ids.admin,
        body: { isActive: false, pin: PIN },
      });
      expect(self.code).toBe('SELF_CHANGE');
    });

    it('the store always keeps an active owner, even when two admins switch off the last two at once', async () => {
      const everything = await prisma.roleGroup.create({
        data: { name: 'Super', permissions: [...ALL_PERMISSIONS] },
      });
      const [one, two] = [
        await makeUser('Super One', 11, everything, true),
        await makeUser('Super Two', 12, everything, true),
      ];
      const secondOwner = await makeUser('Owner Two', 13, s.owner, true);
      const off = (by: string, target: string) =>
        api('PATCH', `/admin/users/${target}`, { as: by, body: { isActive: false, pin: PIN } });
      const results = await Promise.all([off(one.id, ids.admin), off(two.id, secondOwner.id)]);
      expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
      expect(await prisma.user.count({ where: { roleGroupId: s.owner.id, isActive: true } })).toBe(
        1,
      );
      const last = await prisma.user.findFirstOrThrow({
        where: { roleGroupId: s.owner.id, isActive: true },
      });
      expect((await off(one.id, last.id)).code).toBe('LAST_OWNER');
      expect(
        (await api('DELETE', `/admin/users/${last.id}`, { as: one.id, body: { pin: PIN } })).code,
      ).toBe('LAST_OWNER');
    });

    it('taking a role away makes them a customer again, and clears their PIN', async () => {
      const { role, user } = await manager();
      const revoke = await api('DELETE', `/admin/users/${user.id}`, {
        as: ids.admin,
        body: { pin: PIN },
      });
      expect(revoke.status).toBe(204);
      const after = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      expect([after.roleGroupId, after.pinHash]).toEqual([null, null]);
      expect((await api('GET', '/admin/dashboard', { as: user.id })).status).toBe(403);
      expect(role.id).toBeTruthy();
    });
  });

  it('every change in a day was recorded, with who did it', async () => {
    await customerBuys(ids.sara, [{ variantId: s.red.id, quantity: 1 }]);
    await api('PATCH', `/admin/products/${s.product.id}`, {
      as: ids.admin,
      body: { nameEn: 'Changed', ...guard },
    });
    await api('PATCH', '/admin/settings', { as: ids.admin, body: { cartHoldMinutes: 30 } });
    const log = await api('GET', '/admin/audit-log?entity=product', { as: ids.admin });
    expect(log.data.map((e: any) => e.action)).toContain('product.update');
    expect(log.data[0].admin.fullName).toBe('Admin');
    expect((await api('GET', '/admin/settings', { as: ids.admin })).data.cartHoldMinutes).toBe(30);
  });
});
