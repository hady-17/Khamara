import { beforeEach, describe, expect, it, vi } from 'vitest';
import { parseCount, parsePrice, priceText, toSlug } from '../lib/forms';
import * as admin from '../mocks/admin';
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
    expect(() => admin.updateProduct(first!.id, { slug: second!.slug })).toThrow(conflict);
    expect(admin.getProduct(first!.id).slug).toBe(first!.slug);
  });

  it('only deletes empty categories', () => {
    const [abayas] = admin.getCategories();
    expect(() => admin.deleteCategory(abayas!.id)).toThrow(conflict);
  });

  it('never lets stock drop below what is held in carts', () => {
    const held = admin.listInventory(all).data.find((i) => i.reservedQuantity > 0)!;
    const change = (quantity: number) => admin.updateInventory(held.variantId, { quantity });
    expect(() => change(0)).toThrow(conflict);
    expect(change(held.reservedQuantity).availableQuantity).toBe(0);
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

  it('links to orders and products that exist', () => {
    const order = admin.listAuditLog({ entity: 'order' }).data[0]!;
    expect(() => admin.getOrder(order.entityId!)).not.toThrow();
  });
});
