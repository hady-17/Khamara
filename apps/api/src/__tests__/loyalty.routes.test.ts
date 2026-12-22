import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { CustomerDetail, CustomerSummary, LoyaltyCard, Profile } from '@abaya/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { verifyAccessToken } from '../lib/access-token';
import * as customerService from '../modules/customer/customer.service';
import * as loyaltyService from '../modules/loyalty/loyalty.service';
import { loadUser } from '../modules/user/user.service';

vi.mock('../lib/access-token');
vi.mock('../modules/user/user.service');
vi.mock('../modules/customer/customer.service');
vi.mock('../modules/loyalty/loyalty.service');

const ID = '7d0f3c52-6a0b-4b58-9a3e-0d6c3c1f2a11';
const CUSTOMER_ID = '7d0f3c52-6a0b-4b58-9a3e-0d6c3c1f2a22';

const user = (permissions: string[] = []): Profile => ({
  id: ID,
  email: null,
  phone: null,
  fullName: 'Rana',
  preferredLocale: 'ar',
  permissions,
});
const card: LoyaltyCard = { id: 'c1', cardNumber: '12345678', pointsBalance: 40, transactions: [] };
const summary: CustomerSummary = {
  id: CUSTOMER_ID,
  fullName: 'Lina',
  email: 'lina@example.com',
  phone: null,
  orderCount: 2,
  totalSpent: 5000,
  pointsBalance: 40,
};
const detail: CustomerDetail = {
  profile: { ...user(), id: CUSTOMER_ID, fullName: 'Lina' },
  orders: [],
  loyalty: card,
};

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
  vi.mocked(loadUser).mockResolvedValue(user(['customers:read', 'loyalty:write']));
  vi.mocked(loyaltyService.getCard).mockResolvedValue(card);
  vi.mocked(loyaltyService.adjustPoints).mockResolvedValue(card);
  vi.mocked(customerService.listCustomers).mockResolvedValue([summary]);
  vi.mocked(customerService.getCustomer).mockResolvedValue(detail);
});

describe('GET /account/loyalty', () => {
  it('requires authentication', async () => {
    expect((await send('GET', '/account/loyalty')).status).toBe(401);
  });

  it('returns the card', async () => {
    const res = await send('GET', '/account/loyalty', { token: 't' });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data: card });
  });
});

describe('GET /admin/customers', () => {
  it('requires customers:read', async () => {
    vi.mocked(loadUser).mockResolvedValue(user([]));
    expect((await send('GET', '/admin/customers', { token: 't' })).status).toBe(403);
  });

  it('lists customers and passes the search text on', async () => {
    const res = await send('GET', '/admin/customers?q=lina', { token: 't' });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data: [summary] });
    expect(customerService.listCustomers).toHaveBeenCalledWith('lina');
  });

  it('returns one customer', async () => {
    const res = await send('GET', `/admin/customers/${CUSTOMER_ID}`, { token: 't' });
    expect(res.status).toBe(200);
    expect(customerService.getCustomer).toHaveBeenCalledWith(CUSTOMER_ID);
  });
});

describe('POST /admin/loyalty/:userId/adjust', () => {
  const body = { points: 50, note: 'Goodwill', pin: '1234' };

  it('requires loyalty:write', async () => {
    vi.mocked(loadUser).mockResolvedValue(user(['customers:read']));
    const res = await send('POST', `/admin/loyalty/${CUSTOMER_ID}/adjust`, { token: 't', body });
    expect(res.status).toBe(403);
    expect(loyaltyService.adjustPoints).not.toHaveBeenCalled();
  });

  it('adjusts points', async () => {
    const res = await send('POST', `/admin/loyalty/${CUSTOMER_ID}/adjust`, { token: 't', body });
    expect(res.status).toBe(200);
    expect(loyaltyService.adjustPoints).toHaveBeenCalledOnce();
    expect(vi.mocked(loyaltyService.adjustPoints).mock.calls[0]?.[0]).toBe(CUSTOMER_ID);
  });

  it.each([
    ['zero points', { ...body, points: 0 }],
    ['no PIN', { points: 5, note: 'x' }],
    ['a short PIN', { ...body, pin: '12' }],
  ])('rejects %s', async (_name, bad) => {
    const res = await send('POST', `/admin/loyalty/${CUSTOMER_ID}/adjust`, {
      token: 't',
      body: bad,
    });
    expect(res.status).toBe(400);
    expect(loyaltyService.adjustPoints).not.toHaveBeenCalled();
  });
});
