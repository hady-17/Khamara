import type {
  Address,
  ApiSuccess,
  AuthSession,
  Cart,
  CheckoutInput,
  CreateAddressInput,
  LoginInput,
  LoyaltyCard,
  Order,
  Paginated,
  Profile,
  RegisterInput,
  RegisterResult,
  UpdateProfileInput,
} from '@abaya/shared';
import { useAuthStore } from '../stores/authStore';
import { ApiRequestError, request, USE_MOCK, type OrderLine } from './api';

// Signing in, and everything that needs a signed-in customer. Browser only.

const mocks = () => import('../mocks/account');
const post = (body: unknown) => ({ method: 'POST', body: JSON.stringify(body) });

const getSession = () => useAuthStore.getState().session;
const setSession = (session: AuthSession | null) => useAuthStore.getState().setSession(session);

export async function signIn(input: LoginInput): Promise<void> {
  if (USE_MOCK) return setSession((await mocks()).login(input));
  setSession((await request<ApiSuccess<AuthSession>>('/auth/login', post(input))).data);
}

/** Says whether the customer is signed in now, or has to confirm their email first. */
export async function signUp(input: RegisterInput): Promise<'signed-in' | 'confirm-email'> {
  const { session } = USE_MOCK
    ? (await mocks()).register(input)
    : (await request<ApiSuccess<RegisterResult>>('/auth/register', post(input))).data;
  if (!session) return 'confirm-email';
  setSession(session);
  return 'signed-in';
}

/** Asks for a reset email. The answer is the same whether or not the address has an account. */
export async function requestPasswordReset(email: string, locale: string): Promise<void> {
  if (USE_MOCK) return;
  await request('/auth/forgot-password', post({ email, locale }));
}

/** Sets the new password with the code from the email, and signs in with it. */
export async function resetPassword(tokenHash: string, password: string): Promise<void> {
  if (USE_MOCK) return setSession((await mocks()).resetPassword({ tokenHash, password }));
  setSession(
    (await request<ApiSuccess<AuthSession>>('/auth/reset-password', post({ tokenHash, password })))
      .data,
  );
}

/** Always signs out here, even if the server can't be told. */
export async function signOut(): Promise<void> {
  const session = getSession();
  setSession(null);
  if (USE_MOCK || !session) return;
  const headers = { Authorization: `Bearer ${session.accessToken}` };
  await request('/auth/logout', { method: 'POST', headers }).catch(() => {});
}

/** Renew this long before the token runs out, so it can't expire on the way. */
const EARLY_MS = 60_000;
const isFresh = (session: AuthSession) => Date.parse(session.expiresAt) - Date.now() > EARLY_MS;

const signedOut = () => new ApiRequestError(401, 'UNAUTHORIZED', 'Not signed in');

/** Swaps the refresh token for a new session. */
async function renew(): Promise<string> {
  // Another tab may have renewed it, or signed out, in the meantime.
  await useAuthStore.persist?.rehydrate();
  const session = getSession();
  if (!session) throw signedOut();
  if (isFresh(session)) return session.accessToken;

  const body = { refreshToken: session.refreshToken };
  const { data } = await request<ApiSuccess<AuthSession>>('/auth/refresh', post(body));
  setSession(data);
  return data.accessToken;
}

let renewal: Promise<string> | null = null;

/**
 * A refresh token works only once, so calls in this tab share one renewal, and a
 * lock keeps other tabs waiting. Browsers offer locks only on secure pages.
 */
function renewOnce(): Promise<string> {
  renewal ??= (async () => {
    if (typeof navigator === 'undefined' || !navigator.locks) return renew();
    return await navigator.locks.request('khamara-session', renew);
  })().finally(() => {
    renewal = null;
  });
  return renewal;
}

async function accessToken(): Promise<string> {
  const session = getSession();
  if (!session) throw signedOut();
  return isFresh(session) ? session.accessToken : renewOnce();
}

/** An API call as the signed-in person. If the session is no longer valid, it ends here too. */
export async function authed<T>(
  path: string,
  init?: { method: string; body?: string | File; headers?: Record<string, string> },
): Promise<T> {
  try {
    const token = await accessToken();
    const headers = { ...init?.headers, Authorization: `Bearer ${token}` };
    return await request<T>(path, { ...init, headers });
  } catch (error) {
    if (
      error instanceof ApiRequestError &&
      (error.status === 401 || error.code === 'ACCOUNT_DISABLED')
    ) {
      setSession(null);
    }
    throw error;
  }
}

/** The mock has no tokens to check, so it's told who is asking. */
function mockUserId(): string {
  const session = getSession();
  if (!session) throw signedOut();
  return session.user.id;
}

export async function updateProfile(input: UpdateProfileInput): Promise<void> {
  const user = USE_MOCK
    ? (await mocks()).updateProfile(mockUserId(), input)
    : (
        await authed<ApiSuccess<Profile>>('/account/profile', {
          method: 'PATCH',
          body: JSON.stringify(input),
        })
      ).data;
  const session = getSession();
  if (session) setSession({ ...session, user });
}

export async function getAddresses(): Promise<Address[]> {
  if (USE_MOCK) return (await mocks()).getAddresses(mockUserId());
  return (await authed<ApiSuccess<Address[]>>('/account/addresses')).data;
}

/** Adds an address, or changes the one with this id. */
export async function saveAddress(input: CreateAddressInput, id?: string): Promise<void> {
  if (USE_MOCK) return (await mocks()).saveAddress(mockUserId(), input, id);
  const body = JSON.stringify(input);
  await (id
    ? authed(`/account/addresses/${id}`, { method: 'PATCH', body })
    : authed('/account/addresses', { method: 'POST', body }));
}

export async function deleteAddress(id: string): Promise<void> {
  if (USE_MOCK) return (await mocks()).deleteAddress(mockUserId(), id);
  await authed(`/account/addresses/${id}`, { method: 'DELETE' });
}

/** Newest first. */
export async function getOrders(): Promise<Order[]> {
  if (USE_MOCK) return (await mocks()).getOrders(mockUserId());
  return (await authed<Paginated<Order>>('/account/orders?pageSize=100')).data;
}

export async function getLoyaltyCard(): Promise<LoyaltyCard> {
  if (USE_MOCK) return (await mocks()).getLoyaltyCard(mockUserId());
  return (await authed<ApiSuccess<LoyaltyCard>>('/account/loyalty')).data;
}

/**
 * Makes the customer's server cart hold exactly these lines. The server orders what's in
 * its own cart, which may still hold lines from an earlier try, and adding to a line
 * adds to its quantity, so existing lines are set rather than added to.
 */
async function syncServerCart(lines: OrderLine[]): Promise<void> {
  const { data: cart } = await authed<ApiSuccess<Cart>>('/cart');
  const missing = new Map(lines.map((line) => [line.variantId, line.quantity]));
  for (const item of cart.items) {
    const quantity = missing.get(item.variant.id);
    missing.delete(item.variant.id);
    if (quantity === undefined) {
      await authed(`/cart/items/${item.id}`, { method: 'DELETE' });
    } else if (item.quantity !== quantity || item.holdExpiresAt === null) {
      // Also when the hold has ended: setting the quantity holds the stock again.
      await authed(`/cart/items/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ quantity }),
      });
    }
  }
  for (const [variantId, quantity] of missing) {
    await authed('/cart/items', post({ variantId, quantity }));
  }
}

/** Places an order on the account. Name and phone come from the profile. */
export async function placeOrder(input: CheckoutInput, lines: OrderLine[]): Promise<Order> {
  if (USE_MOCK) return (await mocks()).placeOrder(mockUserId(), input, lines);
  await syncServerCart(lines);
  return (await authed<ApiSuccess<Order>>('/checkout', post(input))).data;
}
