import { CART_SESSION_HEADER, type ApiSuccess, type Cart } from '@abaya/shared';
import { useAuthStore } from '../stores/authStore';
import { authed } from './account';
import { request } from './api';

type Call = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: string;
  body?: unknown;
  /** A guest's cart, as the server named it. Not used when someone is signed in. */
  sessionId: string | null;
};

/** The cart on the server: a signed-in customer's by their token, a guest's by its session id. */
export async function callCart({ method = 'GET', path, body, sessionId }: Call): Promise<Cart> {
  const init = { method, ...(body !== undefined && { body: JSON.stringify(body) }) };
  if (useAuthStore.getState().session) {
    return (await authed<ApiSuccess<Cart>>(path, init)).data;
  }
  const headers: Record<string, string> = sessionId ? { [CART_SESSION_HEADER]: sessionId } : {};
  return (await request<ApiSuccess<Cart>>(path, { ...init, headers })).data;
}

/** After signing in: moves the guest's cart into the customer's. Safe to repeat. */
export async function mergeGuestCart(sessionId: string): Promise<Cart> {
  const init = { method: 'POST', body: JSON.stringify({ sessionId }) };
  return (await authed<ApiSuccess<Cart>>('/cart/merge', init)).data;
}
