import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Profile, Return } from '@abaya/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { verifyAccessToken } from '../lib/access-token';
import * as returnsService from '../modules/returns/returns.service';
import { loadUser } from '../modules/user/user.service';

vi.mock('../lib/access-token');
vi.mock('../modules/user/user.service');
vi.mock('../modules/returns/returns.service');

const ID = '7d0f3c52-6a0b-4b58-9a3e-0d6c3c1f2a11';
const ORDER_ID = '7d0f3c52-6a0b-4b58-9a3e-000000000001';
const ITEM_ID = '7d0f3c52-6a0b-4b58-9a3e-000000000002';
const RETURN_ID = '7d0f3c52-6a0b-4b58-9a3e-000000000003';

const user = (permissions: string[]): Profile => ({
  id: ID,
  email: null,
  phone: null,
  fullName: 'Admin',
  preferredLocale: 'ar',
  permissions,
});
const ret: Return = {
  id: RETURN_ID,
  orderId: ORDER_ID,
  orderItemId: ITEM_ID,
  quantity: 1,
  reason: 'Too small',
  status: 'REQUESTED',
  refundAmount: null,
  createdAt: '2026-12-22T00:00:00.000Z',
  updatedAt: '2026-12-22T00:00:00.000Z',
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
  vi.mocked(loadUser).mockResolvedValue(user(['returns:write']));
  vi.mocked(returnsService.listReturns).mockResolvedValue([ret]);
  vi.mocked(returnsService.createReturn).mockResolvedValue(ret);
  vi.mocked(returnsService.updateReturn).mockResolvedValue({ ...ret, status: 'APPROVED' });
});

describe('GET /admin/returns', () => {
  it('needs returns:read', async () => {
    vi.mocked(loadUser).mockResolvedValue(user([]));
    expect((await send('GET', `/admin/returns?orderId=${ORDER_ID}`, { token: 't' })).status).toBe(
      403,
    );
  });

  it('lists the returns of an order', async () => {
    const res = await send('GET', `/admin/returns?orderId=${ORDER_ID}`, { token: 't' });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data: [ret] });
    expect(returnsService.listReturns).toHaveBeenCalledWith(ORDER_ID);
  });

  it('needs an orderId', async () => {
    expect((await send('GET', '/admin/returns', { token: 't' })).status).toBe(400);
  });
});

describe('POST /admin/returns', () => {
  const body = { orderId: ORDER_ID, orderItemId: ITEM_ID, quantity: 1, reason: 'Too small' };

  it('needs returns:write', async () => {
    vi.mocked(loadUser).mockResolvedValue(user(['returns:read']));
    expect((await send('POST', '/admin/returns', { token: 't', body })).status).toBe(403);
  });

  it('logs a return without a PIN', async () => {
    const res = await send('POST', '/admin/returns', { token: 't', body });
    expect(res.status).toBe(201);
    expect(returnsService.createReturn).toHaveBeenCalledOnce();
  });

  it('rejects a zero quantity', async () => {
    const res = await send('POST', '/admin/returns', {
      token: 't',
      body: { ...body, quantity: 0 },
    });
    expect(res.status).toBe(400);
    expect(returnsService.createReturn).not.toHaveBeenCalled();
  });
});

describe('PATCH /admin/returns/:id', () => {
  const patch = (body: object) =>
    send('PATCH', `/admin/returns/${RETURN_ID}`, { token: 't', body });

  it('approves with a PIN', async () => {
    expect((await patch({ status: 'APPROVED', pin: '1234' })).status).toBe(200);
    expect(returnsService.updateReturn).toHaveBeenCalledOnce();
  });

  it('rejects without a PIN', async () => {
    expect((await patch({ status: 'REJECTED' })).status).toBe(200);
  });

  it.each([
    ['approving without a PIN', { status: 'APPROVED' }],
    ['refunding without an amount', { status: 'REFUNDED', pin: '1234' }],
    ['going back to REQUESTED', { status: 'REQUESTED', pin: '1234' }],
  ])('refuses %s', async (_name, body) => {
    expect((await patch(body)).status).toBe(400);
    expect(returnsService.updateReturn).not.toHaveBeenCalled();
  });
});
