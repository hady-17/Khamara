import type { AuditEntry } from '@abaya/shared';
import { ownerSummary } from './account';
import { allOrders } from './orders';
import { products } from './products';
import { daysAgo } from './storage';

// Made-up audit trail for the mock admin: the mock screens don't write entries as they
// change things, so this is a fixed history with the same shapes the API records.

type Admin = { id: string; fullName: string };

/** Someone who made changes and is no longer on the staff list. */
const STAFF: Admin = { id: 'e0000000-0000-4000-8000-000000000002', fullName: 'Lina Haddad' };

type Seed = [
  hoursAgo: number,
  admin: Admin | null,
  action: string,
  entity: string,
  entityId: string | null,
  before: Record<string, unknown> | null,
  after: Record<string, unknown> | null,
];

const id = (n: number) => `a0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** Orders and products are the mock shop's own, so the links in the log open something. */
const seeds = (): Seed[] => {
  // The owner is the mock staff list's first account, so filtering the log by them finds these.
  const { id: ownerId, fullName } = ownerSummary();
  const OWNER: Admin = { id: ownerId, fullName };
  const orders = allOrders();
  const o = (n: number) => orders[n]?.id ?? id(10000 + n);
  const p = (n: number) => products[n]?.id ?? id(2000 + n);
  return [
    [2, STAFF, 'order.status', 'order', o(0), { status: 'PENDING' }, { status: 'CONFIRMED' }],
    [5, STAFF, 'order.status', 'order', o(1), { status: 'CONFIRMED' }, { status: 'PROCESSING' }],
    [
      9,
      OWNER,
      'order.item.quantity',
      'order',
      o(2),
      { quantity: 1 },
      { quantity: 2, note: 'Customer called' },
    ],
    [
      20,
      STAFF,
      'order.cancel',
      'order',
      o(3),
      { status: 'PENDING' },
      { status: 'CANCELLED', reason: 'Customer changed her mind' },
    ],
    [26, OWNER, 'inventory.update', 'variant', id(3001), { quantity: 4 }, { quantity: 12 }],
    [31, OWNER, 'product.update', 'product', p(0), { basePrice: 8900 }, { basePrice: 7900 }],
    [
      50,
      OWNER,
      'settings.update',
      'settings',
      '1',
      { cartHoldMinutes: 15, loyaltyPointsPerUsd: 1 },
      { cartHoldMinutes: 30, loyaltyPointsPerUsd: 2 },
    ],
    [
      53,
      OWNER,
      'shipping_zone.update',
      'shipping_zone',
      id(4001),
      { fee: 300, isActive: true },
      { fee: 350, isActive: true },
    ],
    [
      70,
      STAFF,
      'return.approved',
      'return',
      id(5001),
      { status: 'REQUESTED' },
      { status: 'APPROVED' },
    ],
    [
      74,
      STAFF,
      'return.refunded',
      'return',
      id(5001),
      { status: 'APPROVED' },
      { status: 'REFUNDED', refundAmount: 7900 },
    ],
    [
      96,
      OWNER,
      'loyalty.adjust',
      'user',
      id(6001),
      { points: 20 },
      { points: 70, note: 'Goodwill for a late delivery' },
    ],
    [
      120,
      OWNER,
      'product.create',
      'product',
      p(1),
      null,
      { nameEn: 'Ivory Panel Abaya', slug: 'ivory-panel-abaya', basePrice: 9500, isActive: true },
    ],
    [121, OWNER, 'variant.create', 'variant', id(3002), null, { sku: 'IVP-M-IVORY', size: 'M' }],
    [150, OWNER, 'category.update', 'category', id(7001), { sortOrder: 2 }, { sortOrder: 0 }],
    [190, OWNER, 'staff.grant', 'user', STAFF.id, null, { role: 'Order manager', isActive: true }],
    [
      191,
      OWNER,
      'role.create',
      'role',
      id(8001),
      null,
      { name: 'Order manager', permissions: ['orders:read', 'orders:write', 'returns:write'] },
    ],
    [240, null, 'product.delete', 'product', id(2003), { nameEn: 'Old sample abaya' }, null],
    [300, OWNER, 'order.create', 'order', o(4), null, { total: 12400, source: 'phone' }],
    [410, OWNER, 'admin.pin.set', 'user', OWNER.id, null, null],
    [
      620,
      OWNER,
      'shipping_zone.create',
      'shipping_zone',
      id(4002),
      null,
      { nameEn: 'Bekaa', fee: 500 },
    ],
  ];
};

export const auditLog = (): AuditEntry[] =>
  seeds().map(([hours, admin, action, entity, entityId, before, after], index) => ({
    id: id(9000 + index),
    action,
    entity,
    entityId,
    before,
    after,
    admin,
    ip: '203.0.113.7',
    requestId: null,
    createdAt: daysAgo(hours / 24),
  }));
