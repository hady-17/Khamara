import type { AuthSession, Cart } from '@abaya/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { products } from '../mocks/products';

// The server cart is used when the store isn't on mock data. `window` exists so the store
// also listens for people signing in and out, as it does in a browser.
const memory = new Map<string, string>();
const storage = {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => void memory.set(key, value),
  removeItem: (key: string) => void memory.delete(key),
};
vi.stubGlobal('localStorage', storage);
vi.stubGlobal('window', { localStorage: storage });
const { isShort, maxQuantity, stockFor, useCartStore } = await import('../stores/cartStore');
const { useAuthStore } = await import('../stores/authStore');

const product = products.find((p) => p.slug === 'ivory-panel-abaya')!;
const [first, second] = [product.variants[0]!, product.variants[1]!];
const SESSION = 'g'.repeat(43);
const HOLD = '2030-01-01T00:00:00.000Z';

const item = (
  id: string,
  variant: typeof first,
  quantity: number,
  holdExpiresAt: string | null = HOLD,
) => ({
  id,
  quantity,
  unitPrice: product.basePrice,
  lineTotal: product.basePrice * quantity,
  holdExpiresAt,
  variant,
  product,
});
const serverCart = (
  items: ReturnType<typeof item>[],
  sessionId: string | null = SESSION,
): Cart => ({
  id: 'c1',
  sessionId,
  items,
  itemCount: items.reduce((n, i) => n + i.quantity, 0),
  subtotal: items.reduce((sum, i) => sum + i.lineTotal, 0),
});

const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const cartReply = (cart: Cart, status = 200) => reply(status, { data: cart });
const failure = (status: number, code: string) =>
  reply(status, { error: { code, message: code, requestId: 'r' } });

const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
const sent = () =>
  fetchMock.mock.calls.map(
    ([url, init]) => `${init?.method ?? 'GET'} ${url.replace(/^.*\/api/, '')}`,
  );
const headerOf = (index: number, name: string) =>
  (fetchMock.mock.calls[index]?.[1]?.headers as Record<string, string> | undefined)?.[name];
const body = (index: number) =>
  JSON.parse(fetchMock.mock.calls[index]?.[1]?.body as string) as unknown;
const cart = () => useCartStore.getState();

const signedIn: AuthSession = {
  accessToken: 'token',
  refreshToken: 'refresh',
  expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
  user: {
    id: 'b0000000-0000-4000-8000-000000000001',
    email: 'sara@example.com',
    phone: null,
    fullName: 'Sara',
    preferredLocale: 'ar',
    permissions: [],
  },
};

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  useAuthStore.getState().setSession(null);
  useCartStore.setState({ lines: [], sessionId: null, ready: false });
});

describe('the cart on the server, as a guest', () => {
  it('starts a cart with the first add, and keeps the session the server names', async () => {
    fetchMock.mockResolvedValueOnce(cartReply(serverCart([item('i1', first, 1)]), 201));
    expect(await cart().add(product, first)).toEqual({ ok: true });

    expect(headerOf(0, 'X-Cart-Session')).toBeUndefined();
    expect(body(0)).toEqual({ variantId: first.id, quantity: 1 });
    expect(cart().sessionId).toBe(SESSION);
    expect(cart().ready).toBe(true);
    expect(cart().lines).toMatchObject([{ itemId: 'i1', quantity: 1, holdExpiresAt: HOLD }]);

    fetchMock.mockResolvedValueOnce(
      cartReply(serverCart([item('i1', first, 1), item('i2', second, 1)]), 201),
    );
    await cart().add(product, second);
    expect(headerOf(1, 'X-Cart-Session')).toBe(SESSION);
    expect(cart().lines).toHaveLength(2);
  });

  it('does one change at a time, so two quick taps share one cart', async () => {
    fetchMock
      .mockResolvedValueOnce(cartReply(serverCart([item('i1', first, 1)]), 201))
      .mockResolvedValueOnce(cartReply(serverCart([item('i1', first, 2)]), 201));
    await Promise.all([cart().add(product, first), cart().add(product, first)]);
    expect(headerOf(0, 'X-Cart-Session')).toBeUndefined();
    expect(headerOf(1, 'X-Cart-Session')).toBe(SESSION);
  });

  it('passes on why the server refused', async () => {
    fetchMock.mockResolvedValueOnce(failure(409, 'OUT_OF_STOCK'));
    expect(await cart().add(product, first)).toEqual({ ok: false, code: 'OUT_OF_STOCK' });
    fetchMock.mockResolvedValueOnce(failure(409, 'CART_LIMIT'));
    expect(await cart().add(product, first)).toEqual({ ok: false, code: 'CART_LIMIT' });
    fetchMock.mockRejectedValueOnce(new TypeError('offline'));
    expect(await cart().add(product, first)).toEqual({ ok: false, code: 'UNKNOWN' });
    expect(cart().lines).toEqual([]);
  });

  it('shows a new quantity at once, and tells the server which line', async () => {
    useCartStore.setState({
      lines: [{ itemId: 'i1', quantity: 1, holdExpiresAt: HOLD, variant: first, product }],
      sessionId: SESSION,
      ready: true,
    });
    fetchMock.mockResolvedValueOnce(cartReply(serverCart([item('i1', first, 3)])));
    const pending = cart().setQuantity(first.id, 3);
    expect(cart().lines[0]?.quantity).toBe(3);
    await pending;
    expect(sent()).toEqual(['PATCH /cart/items/i1']);
    expect(body(0)).toEqual({ quantity: 3 });
    expect(headerOf(0, 'X-Cart-Session')).toBe(SESSION);
  });

  it('puts the old quantity back if the server refuses, and asks what is true', async () => {
    useCartStore.setState({
      lines: [{ itemId: 'i1', quantity: 1, holdExpiresAt: HOLD, variant: first, product }],
      sessionId: SESSION,
      ready: true,
    });
    fetchMock
      .mockResolvedValueOnce(failure(409, 'OUT_OF_STOCK'))
      .mockResolvedValueOnce(cartReply(serverCart([item('i1', first, 1)])));
    expect(await cart().setQuantity(first.id, 3)).toEqual({ ok: false, code: 'OUT_OF_STOCK' });
    expect(cart().lines[0]?.quantity).toBe(1);
    await vi.waitFor(() => expect(sent()).toEqual(['PATCH /cart/items/i1', 'GET /cart']));
  });

  it('removes a line on the server too', async () => {
    useCartStore.setState({
      lines: [{ itemId: 'i1', quantity: 1, holdExpiresAt: HOLD, variant: first, product }],
      sessionId: SESSION,
      ready: true,
    });
    fetchMock.mockResolvedValueOnce(cartReply(serverCart([])));
    const pending = cart().remove(first.id);
    expect(cart().lines).toEqual([]);
    await pending;
    expect(sent()).toEqual(['DELETE /cart/items/i1']);
  });

  it('forgets a session the server no longer knows', async () => {
    useCartStore.setState({ sessionId: SESSION });
    fetchMock.mockResolvedValueOnce(cartReply(serverCart([], null)));
    await cart().refresh();
    expect(headerOf(0, 'X-Cart-Session')).toBe(SESSION);
    expect(cart()).toMatchObject({ sessionId: null, lines: [], ready: true });
  });

  it('keeps what it shows if the server cannot be reached, and stops waiting', async () => {
    useCartStore.setState({
      lines: [{ itemId: 'i1', quantity: 1, holdExpiresAt: HOLD, variant: first, product }],
      sessionId: SESSION,
    });
    fetchMock.mockRejectedValueOnce(new TypeError('offline'));
    await cart().refresh();
    expect(cart().lines).toHaveLength(1);
    expect(cart().ready).toBe(true);
  });

  it('forgets the cart after an order was placed from it', () => {
    useCartStore.setState({
      lines: [{ itemId: 'i1', quantity: 1, holdExpiresAt: HOLD, variant: first, product }],
      sessionId: SESSION,
    });
    cart().clear();
    expect(cart()).toMatchObject({ lines: [], sessionId: null });
  });
});

describe('the cart on the server, signed in', () => {
  it('is found by who they are, not by a session id', async () => {
    useAuthStore.getState().setSession(signedIn);
    fetchMock.mockResolvedValue(cartReply(serverCart([item('i1', first, 1)], null)));
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    fetchMock.mockClear();
    useCartStore.setState({ sessionId: null });
    await cart().refresh();
    const headers = fetchMock.mock.calls[0]?.[1]?.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer token');
    expect(headers['X-Cart-Session']).toBeUndefined();
    expect(cart().sessionId).toBeNull();
  });

  it('brings the guest’s cart along when they sign in', async () => {
    useCartStore.setState({
      lines: [{ itemId: 'g1', quantity: 1, holdExpiresAt: HOLD, variant: first, product }],
      sessionId: SESSION,
      ready: true,
    });
    fetchMock.mockResolvedValueOnce(
      cartReply(serverCart([item('m1', first, 1), item('m2', second, 2)], null)),
    );
    useAuthStore.getState().setSession(signedIn);
    await vi.waitFor(() => expect(cart().lines).toHaveLength(2));
    expect(sent()).toEqual(['POST /cart/merge']);
    expect(body(0)).toEqual({ sessionId: SESSION });
    expect(headerOf(0, 'Authorization')).toBe('Bearer token');
    expect(cart().sessionId).toBeNull();
  });

  it('just loads their cart when there is no guest cart to bring', async () => {
    fetchMock.mockResolvedValueOnce(cartReply(serverCart([item('m1', first, 1)], null)));
    useAuthStore.getState().setSession(signedIn);
    await vi.waitFor(() => expect(cart().lines).toHaveLength(1));
    expect(sent()).toEqual(['GET /cart']);
  });

  it('starts empty after signing out, leaving their cart on the server', async () => {
    fetchMock.mockResolvedValueOnce(cartReply(serverCart([item('m1', first, 1)], null)));
    useAuthStore.getState().setSession(signedIn);
    await vi.waitFor(() => expect(cart().lines).toHaveLength(1));
    useAuthStore.getState().setSession(null);
    expect(cart()).toMatchObject({ lines: [], sessionId: null, ready: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not reload when only the token is renewed', async () => {
    fetchMock.mockResolvedValue(cartReply(serverCart([], null)));
    useAuthStore.getState().setSession(signedIn);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    useAuthStore.getState().setSession({ ...signedIn, accessToken: 'renewed' });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('what a line can still be given', () => {
  const line = (variantQuantity: number, quantity: number, holdExpiresAt: string | null) => ({
    variant: { ...first, availableQuantity: variantQuantity },
    product,
    quantity,
    holdExpiresAt,
  });

  it('counts the pieces its own hold keeps, which the shop’s count leaves out', () => {
    const held = line(3, 2, HOLD);
    expect(stockFor(held.variant, held)).toBe(5);
    expect(maxQuantity(held.variant, held)).toBe(5);
    expect(isShort(held)).toBe(false);
  });

  it('does not, once the hold has ended: then it competes with everyone else', () => {
    const ended = line(3, 5, null);
    expect(stockFor(ended.variant, ended)).toBe(3);
    expect(isShort(ended)).toBe(true);
    expect(isShort(line(5, 5, null))).toBe(false);
  });

  it('never goes above what one cart may hold', () => {
    const plenty = line(50, 1, HOLD);
    expect(maxQuantity(plenty.variant, plenty)).toBe(10);
  });
});
