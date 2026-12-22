import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { AdminOrder, Dashboard, Order, Paginated, Profile } from '@abaya/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { verifyAccessToken } from '../lib/access-token';
import * as orderService from '../modules/order/order.service';
import { loadUser } from '../modules/user/user.service';

vi.mock('../lib/access-token');
vi.mock('../modules/user/user.service');
vi.mock('../modules/order/order.service');

const ID = '7d0f3c52-6a0b-4b58-9a3e-0d6c3c1f2a11';
const ORDER_ID = '7d0f3c52-6a0b-4b58-9a3e-000000000001';

const user = (permissions: string[] = []): Profile => ({
  id: ID,
  email: null,
  phone: '+96170111222',
  fullName: 'Rana',
  preferredLocale: 'ar',
  permissions,
});

const makeOrder = (overrides: Partial<Order> = {}): Order => ({
  id: ORDER_ID,
  orderNumber: '10001',
  status: 'PENDING',
  currency: 'USD',
  subtotal: 1200,
  shippingFee: 300,
  total: 1500,
  addressSnapshot: {
    label: 'Home',
    region: 'Beirut',
    city: 'Beirut',
    line1: 'St',
    line2: null,
    fullName: 'Rana',
    phone: '+961',
  },
  notes: null,
  items: [],
  payments: [],
  createdAt: '2026-12-17T00:00:00.000Z',
  updatedAt: '2026-12-17T00:00:00.000Z',
  ...overrides,
});

const makeAdminOrder = (overrides: Partial<AdminOrder> = {}): AdminOrder => ({
  ...makeOrder(),
  email: 'test@example.com',
  cancelReason: null,
  events: [],
  ...overrides,
});

const makePaginated = <T>(items: T[]): Paginated<T> => ({
  data: items,
  meta: { page: 1, pageSize: 20, total: items.length, totalPages: 1 },
});

const makeDashboard = (): Dashboard => ({
  days: [],
  previousSales: 0,
  statusCounts: {
    PENDING: 1,
    CONFIRMED: 0,
    PROCESSING: 0,
    SHIPPED: 0,
    DELIVERED: 0,
    RETURNED: 0,
    CANCELLED: 0,
  },
  recentOrders: [],
});

let server: Server;
const send = async (method: string, path: string, o: { body?: object; token?: string } = {}) => {
  const { port } = server.address() as AddressInfo;
  return fetch(`http://127.0.0.1:${port}/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(o.token && { Authorization: `Bearer ${o.token}` }),
    },
    body: o.body && JSON.stringify(o.body),
  });
};

beforeAll(async () => {
  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
});
afterAll(() => new Promise((resolve) => server.close(resolve)));
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(verifyAccessToken).mockResolvedValue({ userId: ID, email: null, metadata: {} });
  vi.mocked(loadUser).mockResolvedValue(user(['orders:read', 'orders:write', 'dashboard:read']));
  vi.mocked(orderService.listMyOrders).mockResolvedValue(makePaginated([makeOrder()]));
  vi.mocked(orderService.getMyOrder).mockResolvedValue(makeOrder());
  vi.mocked(orderService.listOrders).mockResolvedValue(makePaginated([makeAdminOrder()]));
  vi.mocked(orderService.getAdminOrder).mockResolvedValue(makeAdminOrder());
  vi.mocked(orderService.updateOrderStatus).mockResolvedValue(
    makeAdminOrder({ status: 'CONFIRMED' }),
  );
  vi.mocked(orderService.cancelOrder).mockResolvedValue(makeAdminOrder({ status: 'CANCELLED' }));
  vi.mocked(orderService.getDashboard).mockResolvedValue(makeDashboard());
});

// ---------- Customer routes ----------

describe('GET /account/orders', () => {
  it('requires authentication', async () => {
    expect((await send('GET', '/account/orders')).status).toBe(401);
  });

  it('returns paginated orders', async () => {
    const res = await send('GET', '/account/orders', { token: 't' });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: { data: unknown[]; meta: { total: number } } };
    expect(body.data.data).toHaveLength(1);
    expect(body.data.meta.total).toBe(1);
    expect(orderService.listMyOrders).toHaveBeenCalledOnce();
  });
});

describe('GET /account/orders/:id', () => {
  it('returns a single order', async () => {
    const res = await send('GET', `/account/orders/${ORDER_ID}`, { token: 't' });
    expect(res.status).toBe(200);
    expect(((await res.json()) as { data: Record<string, unknown> }).data.orderNumber).toBe(
      '10001',
    );
  });

  it('requires authentication', async () => {
    expect((await send('GET', `/account/orders/${ORDER_ID}`)).status).toBe(401);
  });
});

// ---------- Admin routes ----------

describe('GET /admin/orders', () => {
  it('requires orders:read permission', async () => {
    vi.mocked(loadUser).mockResolvedValue(user([]));
    expect((await send('GET', '/admin/orders', { token: 't' })).status).toBe(403);
  });

  it('returns paginated orders', async () => {
    const res = await send('GET', '/admin/orders', { token: 't' });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: { data: unknown[]; meta: { total: number } } };
    expect(body.data.data).toHaveLength(1);
    expect((body.data.data[0] as AdminOrder).email).toBe('test@example.com');
  });
});

describe('GET /admin/orders/:id', () => {
  it('returns admin order with events', async () => {
    const res = await send('GET', `/admin/orders/${ORDER_ID}`, { token: 't' });
    expect(res.status).toBe(200);
    expect(((await res.json()) as { data: Record<string, unknown> }).data.cancelReason).toBeNull();
  });
});

describe('PATCH /admin/orders/:id/status', () => {
  it('updates order status', async () => {
    const res = await send('PATCH', `/admin/orders/${ORDER_ID}/status`, {
      token: 't',
      body: { status: 'CONFIRMED', note: 'Verified' },
    });
    expect(res.status).toBe(200);
    expect(((await res.json()) as { data: Record<string, unknown> }).data.status).toBe('CONFIRMED');
    expect(orderService.updateOrderStatus).toHaveBeenCalledOnce();
  });

  it('rejects invalid status', async () => {
    const res = await send('PATCH', `/admin/orders/${ORDER_ID}/status`, {
      token: 't',
      body: { status: 'BOGUS' },
    });
    expect(res.status).toBe(400);
  });

  it('requires orders:write', async () => {
    vi.mocked(loadUser).mockResolvedValue(user(['orders:read']));
    const res = await send('PATCH', `/admin/orders/${ORDER_ID}/status`, {
      token: 't',
      body: { status: 'CONFIRMED' },
    });
    expect(res.status).toBe(403);
  });
});

describe('POST /admin/orders/:id/cancel', () => {
  it('cancels an order', async () => {
    const res = await send('POST', `/admin/orders/${ORDER_ID}/cancel`, {
      token: 't',
      body: { reason: 'Customer request' },
    });
    expect(res.status).toBe(200);
    expect(((await res.json()) as { data: Record<string, unknown> }).data.status).toBe('CANCELLED');
    expect(orderService.cancelOrder).toHaveBeenCalledOnce();
  });

  it('requires orders:write', async () => {
    vi.mocked(loadUser).mockResolvedValue(user(['orders:read']));
    expect(
      (
        await send('POST', `/admin/orders/${ORDER_ID}/cancel`, {
          token: 't',
          body: { reason: 'x' },
        })
      ).status,
    ).toBe(403);
  });
});

describe('GET /admin/dashboard', () => {
  it('returns dashboard data', async () => {
    const res = await send('GET', '/admin/dashboard', { token: 't' });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: Dashboard };
    expect(body.data.statusCounts).toBeDefined();
    expect(orderService.getDashboard).toHaveBeenCalledOnce();
  });

  it('requires dashboard:read', async () => {
    vi.mocked(loadUser).mockResolvedValue(user([]));
    expect((await send('GET', '/admin/dashboard', { token: 't' })).status).toBe(403);
  });
});
