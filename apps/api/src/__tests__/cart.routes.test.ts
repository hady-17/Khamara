import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Cart, Profile } from '@abaya/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { verifyAccessToken } from '../lib/access-token';
import { HttpError } from '../lib/http-error';
import * as cartService from '../modules/cart/cart.service';
import { loadUser } from '../modules/user/user.service';

// Who owns the cart, and validation. The service is mocked, so no database is needed.
vi.mock('../lib/access-token');
vi.mock('../modules/user/user.service');
vi.mock('../modules/cart/cart.service');

const ID = '7d0f3c52-6a0b-4b58-9a3e-0d6c3c1f2a11';
const SESSION = 'a'.repeat(43);
const cart: Cart = { id: ID, sessionId: SESSION, items: [], itemCount: 0, subtotal: 0 };
const user: Profile = {
  id: ID,
  email: null,
  phone: null,
  fullName: 'A',
  preferredLocale: 'ar',
  permissions: [],
};

let server: Server;
const send = async (
  method: string,
  path: string,
  o: { body?: object; token?: string; session?: string } = {},
) => {
  const { port } = server.address() as AddressInfo;
  return fetch(`http://127.0.0.1:${port}/api/cart${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(o.token && { Authorization: `Bearer ${o.token}` }),
      ...(o.session && { 'X-Cart-Session': o.session }),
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
  vi.mocked(cartService.getCart).mockResolvedValue(cart);
  vi.mocked(cartService.addItem).mockResolvedValue(cart);
  vi.mocked(verifyAccessToken).mockResolvedValue({ userId: ID, email: null, metadata: {} });
  vi.mocked(loadUser).mockResolvedValue(user);
});

describe('cart owner', () => {
  it('is the guest session, or nobody if it is missing or malformed', async () => {
    const res = await send('GET', '', { session: SESSION });
    expect(await res.json()).toEqual({ data: cart });
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(cartService.getCart).toHaveBeenLastCalledWith({ sessionId: SESSION });
    await send('GET', '', { session: 'short' });
    expect(cartService.getCart).toHaveBeenLastCalledWith({ sessionId: null });
    await send('GET', '');
    expect(cartService.getCart).toHaveBeenLastCalledWith({ sessionId: null });
  });

  it('is the customer when signed in, whatever session is sent', async () => {
    await send('GET', '', { token: 't', session: SESSION });
    expect(cartService.getCart).toHaveBeenCalledWith({ userId: ID });
  });

  it('is refused, not treated as a guest, when the token is bad', async () => {
    vi.mocked(verifyAccessToken).mockRejectedValue(HttpError.unauthorized());
    expect((await send('GET', '', { token: 'bad', session: SESSION })).status).toBe(401);
    expect(cartService.getCart).not.toHaveBeenCalled();
  });
});

describe('cart changes', () => {
  it('adds an item', async () => {
    const res = await send('POST', '/items', { body: { variantId: ID, quantity: 2 } });
    expect(res.status).toBe(201);
    expect(cartService.addItem).toHaveBeenCalledWith({ sessionId: null }, ID, 2);
  });

  it.each([{ variantId: ID, quantity: 0 }, { variantId: ID, quantity: 11 }, { variantId: 'x' }])(
    'rejects %j',
    async (body) => {
      expect((await send('POST', '/items', { body })).status).toBe(400);
      expect(cartService.addItem).not.toHaveBeenCalled();
    },
  );

  it('only merges for a signed-in customer', async () => {
    const body = { sessionId: SESSION };
    expect((await send('POST', '/merge', { body })).status).toBe(401);
    vi.mocked(cartService.mergeGuestCart).mockResolvedValue(cart);
    expect((await send('POST', '/merge', { body, token: 't' })).status).toBe(200);
    expect(cartService.mergeGuestCart).toHaveBeenCalledExactlyOnceWith(ID, SESSION);
  });
});
