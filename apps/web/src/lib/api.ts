import {
  CART_SESSION_HEADER,
  type ApiError,
  type ApiSuccess,
  type Cart,
  type CategoryNode,
  type GuestCheckoutInput,
  type Order,
  type Paginated,
  type ProductDetail,
  type ProductListQuery,
  type ProductSearchQuery,
  type ProductSummary,
  type ShippingZone,
} from '@abaya/shared';

/** NEXT_PUBLIC_USE_MOCK=true serves everything from src/mocks instead of the API. */
export const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK === 'true';
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

/** Loaded on demand, so the mock catalogue isn't downloaded when the real API is used. */
const mocks = () => import('../mocks');

export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

/** Problems with the PIN itself (wrong, locked out, not set), which the PIN dialog shows. */
export const isPinError = (error: unknown): error is ApiRequestError =>
  error instanceof ApiRequestError &&
  ['INVALID_PIN', 'PIN_LOCKED', 'PIN_NOT_SET'].includes(error.code);

export async function request<T>(
  path: string,
  init?: RequestInit & { headers?: Record<string, string> },
): Promise<T> {
  const res = await fetch(`${API_URL}/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as ApiError | null;
    throw new ApiRequestError(
      res.status,
      body?.error.code ?? 'UNKNOWN',
      body?.error.message ?? `Request failed with status ${res.status}`,
    );
  }
  // 204: done, nothing to return
  return (res.status === 204 ? undefined : await res.json()) as T;
}

/** Catalogue pages can be up to a minute old. Stock is checked again when an order is placed. */
const CATALOG = { next: { revalidate: 60 } };

export const toQuery = (query: object) =>
  new URLSearchParams(
    Object.entries(query).flatMap(([k, v]) => (v === undefined ? [] : [[k, String(v)]])),
  ).toString();

export async function getProducts(query: ProductListQuery): Promise<Paginated<ProductSummary>> {
  if (USE_MOCK) return (await mocks()).listProducts(query);
  return request(`/products?${toQuery(query)}`, CATALOG);
}

export async function searchProducts(
  query: ProductSearchQuery,
): Promise<Paginated<ProductSummary>> {
  if (USE_MOCK) return (await mocks()).searchProducts(query);
  return request(`/products/search?${toQuery(query)}`, CATALOG);
}

/** Null when there's no such product, so pages can show the 404. */
export async function getProduct(slug: string): Promise<ProductDetail | null> {
  if (USE_MOCK) return (await mocks()).findProduct(slug);
  try {
    const path = `/products/${encodeURIComponent(slug)}`;
    return (await request<ApiSuccess<ProductDetail>>(path, CATALOG)).data;
  } catch (error) {
    // 400: not even a valid slug
    if (error instanceof ApiRequestError && [400, 404].includes(error.status)) return null;
    throw error;
  }
}

export async function getCategories(): Promise<CategoryNode[]> {
  if (USE_MOCK) return (await mocks()).categories;
  return (await request<ApiSuccess<CategoryNode[]>>('/categories', CATALOG)).data;
}

export async function getShippingZones(): Promise<ShippingZone[]> {
  if (USE_MOCK) return (await mocks()).shippingZones;
  return (await request<ApiSuccess<ShippingZone[]>>('/shipping-zones', CATALOG)).data;
}

export type OrderLine = { variantId: string; quantity: number };

/**
 * Pushes each cart line to the server one by one and returns the session ID of
 * the resulting server cart. Used by guest checkout to get a valid sessionId.
 * Always creates a fresh cart (no session sent for the first item).
 */
export async function syncGuestCart(lines: OrderLine[]): Promise<string> {
  if (!lines.length) throw new Error('Cart is empty');
  let sessionId: string | null = null;
  for (const line of lines) {
    const headers: Record<string, string> = {};
    if (sessionId) headers[CART_SESSION_HEADER] = sessionId;
    const cart = (
      await request<ApiSuccess<Cart>>('/cart/items', {
        method: 'POST',
        body: JSON.stringify({ variantId: line.variantId, quantity: line.quantity }),
        headers,
      })
    ).data;
    sessionId = cart.sessionId;
  }
  if (!sessionId) throw new Error('Server did not return a cart session');
  return sessionId;
}

/**
 * Places a guest order. The API reads the items from the server-side cart. The
 * mock has no server, so it gets the browser's cart lines instead.
 */
export async function placeGuestOrder(
  input: GuestCheckoutInput,
  lines: OrderLine[],
): Promise<Order> {
  if (USE_MOCK) return (await import('../mocks/orders')).placeGuestOrder(input, lines);
  const body = JSON.stringify(input);
  return (await request<ApiSuccess<Order>>('/checkout/guest', { method: 'POST', body })).data;
}
