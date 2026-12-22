import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { AdminOrder, Profile } from '@abaya/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { verifyAccessToken } from '../lib/access-token';
import * as editService from '../modules/order/order.edit.service';
import { loadUser } from '../modules/user/user.service';

vi.mock('../lib/access-token');
vi.mock('../modules/user/user.service');
vi.mock('../modules/order/order.edit.service');

const ID = '7d0f3c52-6a0b-4b58-9a3e-0d6c3c1f2a11';
const ORDER_ID = '7d0f3c52-6a0b-4b58-9a3e-000000000001';
const ITEM_ID = '7d0f3c52-6a0b-4b58-9a3e-000000000002';
const ZONE_ID = '7d0f3c52-6a0b-4b58-9a3e-000000000003';
const VARIANT_ID = '7d0f3c52-6a0b-4b58-9a3e-000000000004';
const CUSTOMER_ID = '7d0f3c52-6a0b-4b58-9a3e-000000000005';

const user = (permissions: string[]): Profile => ({
  id: ID,
  email: null,
  phone: null,
  fullName: 'Admin',
  preferredLocale: 'ar',
  permissions,
});
const order = {
  id: ORDER_ID,
  orderNumber: '10001',
  status: 'PENDING',
  email: null,
  cancelReason: null,
  events: [],
} as unknown as AdminOrder;

let server: Server;
const send = async (method: string, path: string, body?: object) => {
  const { port } = server.address() as AddressInfo;
  return fetch(`http://127.0.0.1:${port}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer t' },
    body: body && JSON.stringify(body),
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
  vi.mocked(loadUser).mockResolvedValue(user(['orders:write']));
  vi.mocked(editService.createManualOrder).mockResolvedValue(order);
  vi.mocked(editService.updateOrderItemQuantity).mockResolvedValue(order);
  vi.mocked(editService.deleteOrderItem).mockResolvedValue(order);
});

describe('PATCH /admin/orders/:id/items/:itemId', () => {
  const path = `/admin/orders/${ORDER_ID}/items/${ITEM_ID}`;

  it('needs orders:write', async () => {
    vi.mocked(loadUser).mockResolvedValue(user(['orders:read']));
    expect((await send('PATCH', path, { quantity: 2, pin: '1234' })).status).toBe(403);
  });

  it('changes the quantity', async () => {
    expect((await send('PATCH', path, { quantity: 2, pin: '1234' })).status).toBe(200);
    const call = vi.mocked(editService.updateOrderItemQuantity).mock.calls[0];
    expect(call?.[0]).toBe(ORDER_ID);
    expect(call?.[1]).toBe(ITEM_ID);
    expect(call?.[2]).toMatchObject({ quantity: 2, pin: '1234' });
  });

  it.each([
    ['no PIN', { quantity: 2 }],
    ['zero quantity', { quantity: 0, pin: '1234' }],
    ['a short PIN', { quantity: 2, pin: '12' }],
  ])('refuses %s', async (_name, body) => {
    expect((await send('PATCH', path, body)).status).toBe(400);
    expect(editService.updateOrderItemQuantity).not.toHaveBeenCalled();
  });
});

describe('DELETE /admin/orders/:id/items/:itemId', () => {
  const path = `/admin/orders/${ORDER_ID}/items/${ITEM_ID}`;

  it('removes an item with the PIN', async () => {
    expect((await send('DELETE', path, { pin: '1234' })).status).toBe(200);
    expect(editService.deleteOrderItem).toHaveBeenCalledOnce();
  });

  it('refuses without a PIN', async () => {
    expect((await send('DELETE', path, {})).status).toBe(400);
    expect(editService.deleteOrderItem).not.toHaveBeenCalled();
  });
});

describe('POST /admin/orders', () => {
  const base = {
    address: { region: 'Beirut', city: 'Beirut', line1: 'Hamra St' },
    shippingZoneId: ZONE_ID,
    items: [{ variantId: VARIANT_ID, quantity: 1 }],
  };
  const guest = { fullName: 'Walk In', phone: '03 123 456' };

  it('needs orders:write', async () => {
    vi.mocked(loadUser).mockResolvedValue(user([]));
    expect((await send('POST', '/admin/orders', { ...base, guest })).status).toBe(403);
  });

  it('creates an order for a guest', async () => {
    expect((await send('POST', '/admin/orders', { ...base, guest })).status).toBe(201);
    expect(editService.createManualOrder).toHaveBeenCalledOnce();
  });

  it('creates an order for an account', async () => {
    const res = await send('POST', '/admin/orders', { ...base, customerId: CUSTOMER_ID });
    expect(res.status).toBe(201);
  });

  it.each([
    ['neither customer nor guest', base],
    ['both customer and guest', { ...base, guest, customerId: CUSTOMER_ID }],
    ['no items', { ...base, guest, items: [] }],
    ['an unknown region', { ...base, guest, address: { ...base.address, region: 'Mars' } }],
  ])('refuses %s', async (_name, body) => {
    expect((await send('POST', '/admin/orders', body)).status).toBe(400);
    expect(editService.createManualOrder).not.toHaveBeenCalled();
  });
});
