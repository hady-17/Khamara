import type { AuthSession } from '@abaya/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { placeOrder } from '../lib/account';
import { useAuthStore } from '../stores/authStore';

// NEXT_PUBLIC_USE_MOCK isn't set in tests, so these go through the real API client.

const session: AuthSession = {
  accessToken: 'token',
  refreshToken: 'refresh',
  expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
  user: {
    id: 'b0000000-0000-4000-8000-000000000001',
    email: 'sara@example.com',
    phone: '+96171000111',
    fullName: 'Sara',
    preferredLocale: 'ar',
    permissions: [],
  },
};
const reply = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status });

const cartItem = (
  id: string,
  variantId: string,
  quantity: number,
  holdExpiresAt: string | null,
) => ({
  id,
  quantity,
  holdExpiresAt,
  variant: { id: variantId },
});
const HOLD = '2030-01-01T00:00:00.000Z';

const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
const sent = () =>
  fetchMock.mock.calls.map(
    ([url, init]) => `${init?.method ?? 'GET'} ${url.replace(/^.*\/api/, '')}`,
  );
const body = (index: number) =>
  JSON.parse(fetchMock.mock.calls[index]?.[1]?.body as string) as unknown;

const input = {
  shippingZoneId: 'a0000000-0000-4000-8000-000000000001',
  address: { label: 'Home', line1: 'St', line2: null, city: 'Beirut', region: 'Beirut' as const },
};

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  useAuthStore.getState().setSession(session);
});
afterEach(() => vi.unstubAllGlobals());

describe('placing an order as a signed-in customer', () => {
  it('puts the browser cart on the server before ordering', async () => {
    fetchMock
      .mockResolvedValueOnce(reply(200, { data: { items: [] } }))
      .mockResolvedValueOnce(reply(201, { data: {} }))
      .mockResolvedValueOnce(reply(201, { data: {} }))
      .mockResolvedValueOnce(reply(201, { data: { id: 'order' } }));

    const order = await placeOrder(input, [
      { variantId: 'v1', quantity: 2 },
      { variantId: 'v2', quantity: 1 },
    ]);

    expect(sent()).toEqual(['GET /cart', 'POST /cart/items', 'POST /cart/items', 'POST /checkout']);
    expect(body(1)).toEqual({ variantId: 'v1', quantity: 2 });
    expect(body(2)).toEqual({ variantId: 'v2', quantity: 1 });
    expect(order).toEqual({ id: 'order' });
  });

  it('sets, not adds to, what the server cart already holds, and drops the rest', async () => {
    fetchMock
      .mockResolvedValueOnce(
        reply(200, {
          data: {
            items: [
              cartItem('i1', 'v1', 3, HOLD), // wrong quantity
              cartItem('i2', 'v2', 1, HOLD), // right: left alone
              cartItem('i3', 'v3', 1, HOLD), // not in the browser cart
              cartItem('i4', 'v4', 2, null), // right quantity, but the hold ran out
            ],
          },
        }),
      )
      .mockImplementation(() => Promise.resolve(reply(200, { data: {} })));

    await placeOrder(input, [
      { variantId: 'v1', quantity: 2 },
      { variantId: 'v2', quantity: 1 },
      { variantId: 'v4', quantity: 2 },
      { variantId: 'v5', quantity: 1 },
    ]);

    expect(sent()).toEqual([
      'GET /cart',
      'PATCH /cart/items/i1',
      'DELETE /cart/items/i3',
      'PATCH /cart/items/i4',
      'POST /cart/items',
      'POST /checkout',
    ]);
    expect(body(1)).toEqual({ quantity: 2 });
    expect(body(3)).toEqual({ quantity: 2 });
    expect(body(4)).toEqual({ variantId: 'v5', quantity: 1 });
  });

  it('does not order if the server cart could not be set', async () => {
    fetchMock
      .mockResolvedValueOnce(reply(200, { data: { items: [] } }))
      .mockResolvedValueOnce(
        reply(409, { error: { code: 'OUT_OF_STOCK', message: 'x', requestId: 'r' } }),
      );
    await expect(placeOrder(input, [{ variantId: 'v1', quantity: 2 }])).rejects.toMatchObject({
      code: 'OUT_OF_STOCK',
    });
    expect(sent()).not.toContain('POST /checkout');
  });
});
