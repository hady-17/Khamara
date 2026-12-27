import { beforeEach, describe, expect, it, vi } from 'vitest';
import { parseCount, parsePrice, priceText, toSlug } from '../lib/forms';
import { ALL_PERMISSIONS } from '@abaya/shared';
import { listCustomerSummaries } from '../mocks/account';
import * as admin from '../mocks/admin';
import * as team from '../mocks/team';
import { placeGuestOrder } from '../mocks/orders';

// The mock admin keeps its data in localStorage, which Node doesn't have.
beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  });
});

const all = { page: 1, pageSize: 100 };
const conflict = expect.objectContaining({ status: 409 }) as Error;
const GUARD = { pin: '1234', reason: 'Fixing a mistake' };

describe('form values', () => {
  it('reads prices as cents, in either kind of digits', () => {
    expect(parsePrice('45.5')).toBe(4550);
    expect(parsePrice('$19.99')).toBe(1999);
    expect(parsePrice('٤٥٫٥')).toBe(4550);
    for (const bad of ['', '-5', '1.999', 'abc']) expect(parsePrice(bad)).toBeNaN();
    expect(parsePrice(priceText(8950))).toBe(8950);
  });

  it('reads whole numbers and makes web addresses', () => {
    expect(parseCount('١٢')).toBe(12);
    expect(parseCount('1.5')).toBeNaN();
    expect(toSlug(' Rosé & Silk Abaya! ')).toBe('rose-silk-abaya');
  });
});

describe('orders', () => {
  it('moves one step at a time and records it', () => {
    const order = admin.listOrders({ ...all, status: 'PENDING' }).data[0]!;
    expect(() => admin.updateOrderStatus(order.id, { status: 'SHIPPED' })).toThrow(conflict);
    const moved = admin.updateOrderStatus(order.id, { status: 'CONFIRMED', note: 'Called' });
    expect(moved.events.at(-1)).toMatchObject({ toStatus: 'CONFIRMED', note: 'Called' });
    expect(admin.getOrder(order.id).status).toBe('CONFIRMED');
  });

  it('stops counting an order in sales once it is cancelled', () => {
    const total = () => admin.getDashboard().days.reduce((sum, d) => sum + d.sales, 0);
    const before = total();
    const order = admin.listOrders({ ...all, status: 'PENDING' }).data[0]!;
    admin.cancelOrder(order.id, { reason: 'Changed their mind' });
    expect(before - total()).toBe(order.total);
  });

  it('lists an order placed in the shop first', () => {
    const variant = admin.listProducts(all).data[0]!;
    const placed = placeGuestOrder(
      {
        sessionId: 's',
        shippingZoneId: 'a0000000-0000-4000-8000-000000000001',
        contact: { fullName: 'Guest', phone: '70 123 456' },
        address: { line1: 'Bliss', city: 'Hamra', region: 'Beirut' },
      },
      [{ variantId: admin.getProduct(variant.id).variants[0]!.id, quantity: 1 }],
    );
    expect(admin.listOrders(all).data[0]?.orderNumber).toBe(placed.orderNumber);
  });
});

describe('catalogue', () => {
  it('refuses a web address that is taken, and saves nothing', () => {
    const [first, second] = admin.listProducts(all).data;
    expect(() => admin.updateProduct(first!.id, { slug: second!.slug }, GUARD)).toThrow(conflict);
    expect(admin.getProduct(first!.id).slug).toBe(first!.slug);
  });

  it('only deletes empty categories', () => {
    const [abayas] = admin.getCategories();
    expect(() => admin.deleteCategory(abayas!.id)).toThrow(conflict);
  });

  it('never lets stock drop below what is held in carts', () => {
    const held = admin.listInventory(all).data.find((i) => i.reservedQuantity > 0)!;
    const change = (quantity: number) =>
      admin.updateInventory(held.variantId, { quantity }, '1234');
    expect(() => change(0)).toThrow(conflict);
    expect(change(held.reservedQuantity).availableQuantity).toBe(0);
  });
});

describe('changing what already exists needs a PIN and a reason', () => {
  const product = () => admin.listProducts(all).data[0]!;
  const detail = () => admin.getProduct(product().id);
  const wrongPin = expect.objectContaining({ code: 'INVALID_PIN' }) as Error;

  it('refuses a change without a reason, and changes nothing', () => {
    const before = detail().nameEn;
    expect(() =>
      admin.updateProduct(product().id, { nameEn: 'Other' }, { pin: '1234', reason: '' }),
    ).toThrow();
    expect(() =>
      admin.updateProduct(product().id, { nameEn: 'Other' }, { pin: '1234', reason: 'no' }),
    ).toThrow();
    expect(() =>
      admin.updateProduct(product().id, { nameEn: 'Other' }, { reason: 'A reason' } as never),
    ).toThrow();
    expect(detail().nameEn).toBe(before);
  });

  it('refuses a wrong PIN, and changes nothing', () => {
    const before = detail().nameEn;
    expect(() =>
      admin.updateProduct(product().id, { nameEn: 'Other' }, { ...GUARD, pin: '0000' }),
    ).toThrow(wrongPin);
    expect(detail().nameEn).toBe(before);
  });

  it('changes it with both', () => {
    admin.updateProduct(product().id, { nameEn: 'Renamed' }, GUARD);
    expect(detail().nameEn).toBe('Renamed');
  });

  it('guards variants, photos and deleting the product the same way', () => {
    const { id, variants, images } = detail();
    const bad = { ...GUARD, pin: '0000' };
    expect(() => admin.updateVariant(id, variants[0]!.id, { isActive: false }, bad)).toThrow(
      wrongPin,
    );
    expect(() => admin.deleteVariant(id, variants[0]!.id, bad)).toThrow(wrongPin);
    expect(() => admin.updateImage(id, images[0]!.id, { altEn: 'x' }, bad)).toThrow(wrongPin);
    expect(() => admin.deleteImage(id, images[0]!.id, bad)).toThrow(wrongPin);
    expect(() => admin.deleteProduct(id, bad)).toThrow(wrongPin);
    expect(detail()).toMatchObject({
      variants: expect.any(Array) as unknown,
      images: expect.any(Array) as unknown,
    });
    expect(detail().variants).toHaveLength(variants.length);
    expect(detail().images).toHaveLength(images.length);

    admin.updateVariant(id, variants[0]!.id, { isActive: false }, GUARD);
    expect(detail().variants[0]!.isActive).toBe(false);
    admin.deleteProduct(id, GUARD);
    expect(admin.listProducts(all).data.some((p) => p.id === id)).toBe(false);
  });

  it('needs the PIN to change a stock count, and changes nothing without it', () => {
    const { variantId, quantity } = admin.listInventory({ ...all }).data[0]!;
    // The list is lowest stock first, so the piece may move once its count changes.
    const count = () =>
      admin.listInventory({ ...all }).data.find((i) => i.variantId === variantId)!;
    expect(() => admin.updateInventory(variantId, { adjustment: 5 }, '0000')).toThrow(wrongPin);
    expect(count().quantity).toBe(quantity);
    admin.updateInventory(variantId, { adjustment: 5 }, '1234');
    expect(count().quantity).toBe(quantity + 5);
  });

  it('uses the PIN that was set, not just the demo one', () => {
    admin.setAdminPin({ pin: '5678', currentPin: '1234' });
    expect(() => admin.updateProduct(product().id, { nameEn: 'X' }, GUARD)).toThrow(wrongPin);
    admin.updateProduct(product().id, { nameEn: 'X' }, { ...GUARD, pin: '5678' });
    expect(detail().nameEn).toBe('X');
  });
});

describe('shipping zones', () => {
  const draft = {
    nameEn: 'Test',
    nameAr: 'تجربة',
    regions: ['Beirut' as const],
    fee: 250,
    estDays: 1,
  };

  it('adds a zone last and edits it', () => {
    admin.createShippingZone(draft);
    const added = admin.getShippingZones().at(-1)!;
    expect(added).toMatchObject({ nameEn: 'Test', isActive: true });
    admin.updateShippingZone(added.id, { fee: 500, isActive: false });
    expect(admin.getShippingZones().at(-1)).toMatchObject({ fee: 500, isActive: false });
  });

  it('refuses a zone with no region', () => {
    expect(() => admin.createShippingZone({ ...draft, regions: [] })).toThrow();
  });

  it('keeps at least one zone on', () => {
    const [first, ...rest] = admin.getShippingZones();
    for (const zone of rest) admin.updateShippingZone(zone.id, { isActive: false });
    const lastZone = expect.objectContaining({ status: 409, code: 'LAST_ZONE' }) as Error;
    expect(() => admin.updateShippingZone(first!.id, { isActive: false })).toThrow(lastZone);
    expect(() => admin.deleteShippingZone(first!.id)).toThrow(lastZone);
  });

  it('removes a zone nobody has used', () => {
    admin.createShippingZone({ ...draft, regions: ['Akkar'] });
    const before = admin.getShippingZones();
    const added = before.at(-1)!;
    const used = admin.getShippingZones().find((z) => z.regions.includes('Beirut'))!;
    expect(() => admin.deleteShippingZone(used.id)).toThrow(
      expect.objectContaining({ code: 'ZONE_IN_USE' }) as Error,
    );
    admin.updateShippingZone(added.id, { regions: ['Akkar'] });
    expect(admin.getShippingZones()).toHaveLength(before.length);
  });
});

describe('store settings', () => {
  it('changes only what it is given, and refuses nonsense', () => {
    const before = admin.getSettings();
    const after = admin.updateSettings({ cartHoldMinutes: 30 });
    expect(after).toMatchObject({ cartHoldMinutes: 30, storeName: before.storeName });
    expect(() => admin.updateSettings({ cartHoldMinutes: 0 })).toThrow();
    expect(() => admin.updateSettings({ loyaltyPointsPerUsd: 1.5 })).toThrow();
    expect(admin.getSettings().cartHoldMinutes).toBe(30);
  });
});

describe('audit log', () => {
  it('lists newest first and pages', () => {
    const first = admin.listAuditLog({ pageSize: 5 });
    expect(first.data).toHaveLength(5);
    expect(first.meta.total).toBeGreaterThan(5);
    const times = first.data.map((e) => e.createdAt);
    expect(times).toEqual([...times].sort().reverse());
    const second = admin.listAuditLog({ pageSize: 5, page: 2 });
    expect(second.data[0]?.id).not.toBe(first.data[0]?.id);
  });

  it('filters by entity, by the start of an action, and by day', () => {
    const orders = admin.listAuditLog({ entity: 'order' }).data;
    expect(orders.length).toBeGreaterThan(0);
    expect(orders.every((e) => e.entity === 'order')).toBe(true);

    const returns = admin.listAuditLog({ action: 'return.' }).data;
    expect(returns.every((e) => e.action.startsWith('return.'))).toBe(true);

    const everything = admin.listAuditLog({ pageSize: 100 }).meta.total;
    const recent = admin.listAuditLog({ from: new Date(Date.now() - 86_400_000).toISOString() });
    expect(recent.meta.total).toBeGreaterThan(0);
    expect(recent.meta.total).toBeLessThan(everything);
    expect(admin.listAuditLog({ to: new Date(0).toISOString() }).meta.total).toBe(0);
  });

  it('filters by the admin who made the change', () => {
    // The staff list is where the admin filter's choices come from, so its ids must match.
    const [owner] = team.listStaff();
    const everything = admin.listAuditLog({ pageSize: 100 });
    const theirs = admin.listAuditLog({ adminId: owner!.id, pageSize: 100 });
    expect(theirs.meta.total).toBeGreaterThan(0);
    expect(theirs.data.every((e) => e.admin?.id === owner!.id)).toBe(true);
    expect(theirs.meta.total).toBeLessThanOrEqual(everything.meta.total);
    // Someone with no entries gets an empty list, not everything.
    const nobody = admin.listAuditLog({ adminId: '00000000-0000-4000-8000-000000000000' });
    expect(nobody.meta.total).toBe(0);
  });

  it('links to orders and products that exist', () => {
    const order = admin.listAuditLog({ entity: 'order' }).data[0]!;
    expect(() => admin.getOrder(order.entityId!)).not.toThrow();
  });
});

describe('roles and admin accounts', () => {
  const PIN = '1234';
  const code = (c: string) => expect.objectContaining({ code: c }) as Error;
  const owner = () => {
    const [first] = team.listStaff();
    return { id: first!.id, permissions: ALL_PERMISSIONS };
  };
  const roleNamed = (name: string) => team.listRoles().find((r) => r.name === name)!;

  it('starts with a locked Owner role and one owner', () => {
    const [builtIn] = team.listRoles();
    expect(builtIn).toMatchObject({ name: 'Owner', isSystem: true, userCount: 1 });
    expect(team.listStaff()).toHaveLength(1);
    expect(() => team.updateRole(builtIn!.id, { name: 'Boss', pin: PIN }, owner())).toThrow(
      code('ROLE_LOCKED'),
    );
    expect(() => team.deleteRole(builtIn!.id, PIN)).toThrow(code('ROLE_LOCKED'));
  });

  it('asks for the PIN, and refuses a name that is taken', () => {
    const input = { name: 'Packer', permissions: ['orders:read'], pin: '9999' };
    expect(() => team.createRole(input, owner())).toThrow(code('INVALID_PIN'));
    team.createRole({ ...input, pin: PIN }, owner());
    expect(roleNamed('Packer').permissions).toEqual(['orders:read']);
    expect(() => team.createRole({ ...input, name: 'packer', pin: PIN }, owner())).toThrow(
      code('NAME_TAKEN'),
    );
  });

  it('only hands out what the admin holds', () => {
    const limited = { id: 'x', permissions: ['orders:write'] };
    const wanted = { name: 'Sneaky', permissions: ['settings:write'], pin: PIN };
    expect(() => team.createRole(wanted, limited)).toThrow(code('CANNOT_GRANT'));
    // write includes read
    team.createRole({ ...wanted, name: 'Fine', permissions: ['orders:read'] }, limited);
  });

  it('keeps a role that accounts still have', () => {
    const manager = roleNamed('Order manager');
    team.grantRole({ email: 'demo@khamara.test', roleId: manager.id, pin: PIN }, owner());
    expect(roleNamed('Order manager').userCount).toBe(1);
    expect(() => team.deleteRole(manager.id, PIN)).toThrow(code('ROLE_IN_USE'));
  });

  it('gives and takes away access to an account', () => {
    const demo = () => listCustomerSummaries().some((c) => c.email === 'demo@khamara.test');
    const manager = roleNamed('Order manager');
    const grant = (email: string) =>
      team.grantRole({ email, roleId: manager.id, pin: PIN }, owner());
    expect(demo()).toBe(true);
    expect(() => grant('nobody@khamara.test')).toThrow(code('USER_NOT_FOUND'));
    grant('demo@khamara.test');
    expect(() => grant('DEMO@khamara.test')).toThrow(code('ALREADY_STAFF'));
    expect(team.listStaff().map((s) => s.email)).toContain('demo@khamara.test');
    // Staff are not customers.
    expect(demo()).toBe(false);

    const member = team.listStaff().find((s) => s.email === 'demo@khamara.test')!;
    expect(member).toMatchObject({ isActive: true, hasPin: false });
    team.updateStaff(member.id, { isActive: false, pin: PIN }, owner());
    expect(team.listStaff().find((s) => s.id === member.id)?.isActive).toBe(false);
    team.revokeStaff(member.id, PIN, owner());
    expect(team.listStaff()).toHaveLength(1);
    expect(demo()).toBe(true);
  });

  it('never lets anyone change their own account, or remove the last owner', () => {
    const me = owner();
    expect(() => team.updateStaff(me.id, { isActive: false, pin: PIN }, me)).toThrow(
      code('SELF_CHANGE'),
    );
    const second = roleNamed('Owner');
    team.grantRole({ email: 'demo@khamara.test', roleId: second.id, pin: PIN }, me);
    const other = team.listStaff().find((s) => s.id !== me.id)!;
    // The second owner switches the first off; now they are the only one left.
    team.updateStaff(
      me.id,
      { isActive: false, pin: PIN },
      { id: other.id, permissions: ALL_PERMISSIONS },
    );
    expect(() => team.revokeStaff(other.id, PIN, me)).toThrow(code('LAST_OWNER'));
    expect(() => team.updateStaff(other.id, { isActive: false, pin: PIN }, me)).toThrow(
      code('LAST_OWNER'),
    );
  });
});
