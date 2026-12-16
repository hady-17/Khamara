import type { AuthSession } from '@abaya/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAddresses, signIn, signOut, signUp } from '../lib/account';
import { safeNextPath } from '../lib/next-path';
import { useAuthStore } from '../stores/authStore';

// NEXT_PUBLIC_USE_MOCK isn't set in tests, so these go through the real API client.

const session = (token: string, expiresInMs: number): AuthSession => ({
  accessToken: token,
  refreshToken: `${token}-refresh`,
  expiresAt: new Date(Date.now() + expiresInMs).toISOString(),
  user: {
    id: 'b0000000-0000-4000-8000-000000000001',
    email: 'sara@example.com',
    phone: null,
    fullName: 'Sara',
    preferredLocale: 'ar',
    permissions: [],
  },
});

const HOUR = 3_600_000;
const reply = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status });
const failure = (status: number, code: string) =>
  reply(status, { error: { code, message: code, requestId: 'r' } });

const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
const current = () => useAuthStore.getState().session;
const calls = () => fetchMock.mock.calls.map(([url]) => url.replace(/^.*\/api/, ''));

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  useAuthStore.getState().setSession(null);
});
afterEach(() => vi.unstubAllGlobals());

describe('signing in', () => {
  it('keeps the session, and nothing when the password is wrong', async () => {
    fetchMock.mockResolvedValueOnce(failure(401, 'INVALID_CREDENTIALS'));
    await expect(signIn({ email: 'a@b.co', password: 'x' })).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
    expect(current()).toBeNull();

    fetchMock.mockResolvedValueOnce(reply(200, { data: session('a', HOUR) }));
    await signIn({ email: 'a@b.co', password: 'x' });
    expect(current()?.accessToken).toBe('a');
  });

  it('asks to confirm the email when sign-up returns no session', async () => {
    fetchMock.mockResolvedValueOnce(reply(201, { data: { session: null } }));
    const input = { email: 'a@b.co', password: 'longenough', fullName: 'A' };
    expect(await signUp(input)).toBe('confirm-email');
    expect(current()).toBeNull();
  });
});

describe('a signed-in call', () => {
  it('renews an expired token once, even for calls made together', async () => {
    useAuthStore.getState().setSession(session('old', -1));
    fetchMock.mockImplementation((url) =>
      Promise.resolve(
        url.endsWith('/auth/refresh')
          ? reply(200, { data: session('new', HOUR) })
          : reply(200, { data: [] }),
      ),
    );
    await Promise.all([getAddresses(), getAddresses()]);
    expect(calls().filter((path) => path === '/auth/refresh')).toHaveLength(1);
    const last = fetchMock.mock.calls.at(-1)?.[1]?.headers as Record<string, string>;
    expect(last.Authorization).toBe('Bearer new');
  });

  it('ends the session when it can no longer be renewed', async () => {
    useAuthStore.getState().setSession(session('old', -1));
    fetchMock.mockResolvedValue(failure(401, 'UNAUTHORIZED'));
    await expect(getAddresses()).rejects.toThrow();
    expect(current()).toBeNull();
  });

  it('keeps the session when the server is only unreachable', async () => {
    useAuthStore.getState().setSession(session('a', HOUR));
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(getAddresses()).rejects.toThrow();
    expect(current()).not.toBeNull();
  });
});

describe('signing out', () => {
  it('works even if the server does not answer', async () => {
    useAuthStore.getState().setSession(session('a', HOUR));
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await signOut();
    expect(current()).toBeNull();
  });
});

describe('safeNextPath', () => {
  it('only allows pages of the store', () => {
    expect(safeNextPath('/account/orders')).toBe('/account/orders');
    for (const bad of [undefined, 'https://evil.test', '//evil.test', '/\\evil.test']) {
      expect(safeNextPath(bad)).toBe('/account');
    }
  });
});
