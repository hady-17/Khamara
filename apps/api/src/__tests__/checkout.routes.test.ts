import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Order, Profile, ShippingZone } from '@abaya/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { verifyAccessToken } from '../lib/access-token';
import * as checkoutService from '../modules/checkout/checkout.service';
import * as shippingService from '../modules/shipping/shipping.service';
import { loadUser } from '../modules/user/user.service';

vi.mock('../lib/access-token');
vi.mock('../modules/user/user.service');
vi.mock('../modules/checkout/checkout.service');
vi.mock('../modules/shipping/shipping.service');

const ID = '7d0f3c52-6a0b-4b58-9a3e-0d6c3c1f2a11';
const ZONE_ID = '7d0f3c52-6a0b-4b58-9a3e-0d6c3c1f2a99';
const user: Profile = {
  id: ID,
  email: null,
  phone: '+96170111222',
  fullName: 'Rana',
  preferredLocale: 'ar',
  permissions: [],
};
const zone: ShippingZone = {
  id: ZONE_ID,
  nameEn: 'Beirut',
  nameAr: 'بيروت',
  regions: ['Beirut'],
  fee: 300,
  estDays: 1,
};
const order: Order = {
  id: 'o1',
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
    line1: 'Hamra St',
    line2: null,
    fullName: 'Rana',
    phone: '+96170111222',
  },
  notes: null,
  items: [],
  payments: [],
  createdAt: '2026-12-17T00:00:00.000Z',
  updatedAt: '2026-12-17T00:00:00.000Z',
};
const address = { region: 'Beirut' as const, city: 'Beirut', line1: 'Hamra St' };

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
  vi.mocked(loadUser).mockResolvedValue(user);
  vi.mocked(checkoutService.checkoutCustomer).mockResolvedValue(order);
  vi.mocked(checkoutService.checkoutGuest).mockResolvedValue(order);
  vi.mocked(shippingService.listActiveZones).mockResolvedValue([zone]);
});

describe('GET /shipping-zones', () => {
  it('returns active zones', async () => {
    const res = await send('GET', '/shipping-zones');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data: [zone] });
  });
});

describe('POST /checkout', () => {
  const body = { shippingZoneId: ZONE_ID, address };

  it('requires authentication', async () => {
    expect((await send('POST', '/checkout', { body })).status).toBe(401);
  });

  it('never takes prices, totals or status from the request', async () => {
    await send('POST', '/checkout', {
      token: 't',
      body: {
        ...body,
        total: 1,
        subtotal: 1,
        shippingFee: 0,
        status: 'DELIVERED',
        userId: 'x',
        discountTotal: 999,
      },
    });
    const [calledUser, calledInput] = vi.mocked(checkoutService.checkoutCustomer).mock.calls[0]!;
    expect(calledUser.id).toBe(ID);
    for (const field of ['total', 'subtotal', 'shippingFee', 'status', 'userId', 'discountTotal']) {
      expect(calledInput).not.toHaveProperty(field);
    }
  });

  it('creates an order for a customer', async () => {
    const res = await send('POST', '/checkout', { token: 't', body });
    expect(res.status).toBe(201);
    expect(checkoutService.checkoutCustomer).toHaveBeenCalledOnce();
    const [calledUser, calledInput] = vi.mocked(checkoutService.checkoutCustomer).mock.calls[0]!;
    expect(calledUser.id).toBe(ID);
    expect(calledInput.shippingZoneId).toBe(ZONE_ID);
  });

  it('passes contact when provided', async () => {
    await send('POST', '/checkout', {
      token: 't',
      body: { ...body, contact: { phone: '70 123 456' } },
    });
    const input = vi.mocked(checkoutService.checkoutCustomer).mock.calls[0]![1];
    expect(input.contact?.phone).toBe('+96170123456');
  });

  it('passes expectedTotal when provided', async () => {
    await send('POST', '/checkout', { token: 't', body: { ...body, expectedTotal: 1500 } });
    const input = vi.mocked(checkoutService.checkoutCustomer).mock.calls[0]![1];
    expect(input.expectedTotal).toBe(1500);
  });

  it('rejects invalid body', async () => {
    expect(
      (await send('POST', '/checkout', { token: 't', body: { shippingZoneId: '' } })).status,
    ).toBe(400);
    expect(checkoutService.checkoutCustomer).not.toHaveBeenCalled();
  });
});

describe('POST /checkout/guest', () => {
  const body = {
    sessionId: 'abc123',
    shippingZoneId: ZONE_ID,
    contact: { fullName: 'Guest G', phone: '03 123 456' },
    address,
  };

  it('creates an order for a guest', async () => {
    const res = await send('POST', '/checkout/guest', { body });
    expect(res.status).toBe(201);
    expect(checkoutService.checkoutGuest).toHaveBeenCalledOnce();
    const input = vi.mocked(checkoutService.checkoutGuest).mock.calls[0]![0];
    expect(input.sessionId).toBe('abc123');
    expect(input.contact.fullName).toBe('Guest G');
  });

  it('does not require authentication', async () => {
    const res = await send('POST', '/checkout/guest', { body });
    expect(res.status).toBe(201);
  });

  it('rejects missing contact', async () => {
    const { contact: _, ...noContact } = body;
    expect((await send('POST', '/checkout/guest', { body: noContact })).status).toBe(400);
    expect(checkoutService.checkoutGuest).not.toHaveBeenCalled();
  });

  it('rejects missing sessionId', async () => {
    const { sessionId: _, ...noSession } = body;
    expect((await send('POST', '/checkout/guest', { body: noSession })).status).toBe(400);
    expect(checkoutService.checkoutGuest).not.toHaveBeenCalled();
  });

  it('defaults paymentMethod to COD', async () => {
    await send('POST', '/checkout/guest', { body });
    const input = vi.mocked(checkoutService.checkoutGuest).mock.calls[0]![0];
    expect(input.paymentMethod).toBe('COD');
  });
});
