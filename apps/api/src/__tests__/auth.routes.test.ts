import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { ApiError, Profile } from '@abaya/shared';
import express from 'express';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { verifyAccessToken } from '../lib/access-token';
import { HttpError } from '../lib/http-error';
import { authenticate } from '../middleware/auth';
import { errorHandler } from '../middleware/error-handler';
import { requirePermission } from '../middleware/rbac';
import * as authService from '../modules/auth/auth.service';
import { loadUser } from '../modules/user/user.service';

vi.mock('../lib/access-token');
vi.mock('../modules/auth/auth.service');
vi.mock('../modules/user/user.service');

const user: Profile = {
  id: '7d0f3c52-6a0b-4b58-9a3e-0d6c3c1f2a11',
  email: 'a@example.com',
  phone: null,
  fullName: 'A',
  preferredLocale: 'ar',
  permissions: [],
};
const session = { accessToken: 'at', refreshToken: 'rt', expiresAt: '2030-01-01T00:00:00Z', user };

let server: Server;
const listen = async (app: express.Express) => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
};
const request = async (method: string, path: string, o: { body?: object; token?: string } = {}) => {
  const { port } = server.address() as AddressInfo;
  const res = await fetch(`http://127.0.0.1:${port}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(o.token && { Authorization: `Bearer ${o.token}` }),
    },
    body: o.body && JSON.stringify(o.body),
  });
  const text = await res.text();
  return {
    status: res.status,
    headers: res.headers,
    body: (text ? JSON.parse(text) : null) as unknown,
  };
};
const errorCode = (res: { body: unknown }) => (res.body as ApiError).error.code;

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(verifyAccessToken).mockResolvedValue({ userId: user.id, email: null, metadata: {} });
  vi.mocked(loadUser).mockResolvedValue(user);
});
afterEach(() => new Promise((resolve) => server.close(resolve)));

describe('/api/auth', () => {
  beforeEach(() => listen(createApp()));

  it('logs in with a normalised email and forbids caching the tokens', async () => {
    vi.mocked(authService.login).mockResolvedValue(session);
    const res = await request('POST', '/api/auth/login', {
      body: { email: ' A@Example.com ', password: 'secret' },
    });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: session });
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(authService.login).toHaveBeenCalledWith({ email: 'a@example.com', password: 'secret' });
  });

  it('rejects weak sign-ups before calling Supabase', async () => {
    const res = await request('POST', '/api/auth/register', {
      body: { email: 'a@example.com', password: 'short', fullName: 'A' },
    });
    expect(res.status).toBe(400);
    expect(authService.register).not.toHaveBeenCalled();
  });

  it('needs a token to log out', async () => {
    expect((await request('POST', '/api/auth/logout')).status).toBe(401);
    expect((await request('POST', '/api/auth/logout', { token: 't' })).status).toBe(204);
    expect(authService.logout).toHaveBeenCalledExactlyOnceWith('t');
  });

  // Last in this block: it uses up the login allowance for this process.
  it('blocks repeated failed logins with the usual error shape', async () => {
    vi.mocked(authService.login).mockRejectedValue(new HttpError(401, 'INVALID_CREDENTIALS', 'x'));
    const body = { email: 'a@example.com', password: 'wrong' };
    for (let i = 0; i < 10; i++) {
      expect((await request('POST', '/api/auth/login', { body })).status).toBe(401);
    }
    const res = await request('POST', '/api/auth/login', { body });
    expect(res.status).toBe(429);
    expect(errorCode(res)).toBe('TOO_MANY_REQUESTS');
  });
});

describe('GET /api/account/profile', () => {
  beforeEach(() => listen(createApp()));

  it('returns the signed-in user', async () => {
    const res = await request('GET', '/api/account/profile', { token: 't' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: user });
  });

  it('returns 401 without a token', async () => {
    const res = await request('GET', '/api/account/profile');
    expect(res.status).toBe(401);
    expect(loadUser).not.toHaveBeenCalled();
  });
});

describe('requirePermission', () => {
  beforeEach(() =>
    listen(
      express()
        .get('/read', authenticate, requirePermission('products:read'), (_req, res) => {
          res.json({});
        })
        .get('/write', authenticate, requirePermission('products:write'), (_req, res) => {
          res.json({});
        })
        .use(errorHandler),
    ),
  );

  it.each([
    { permissions: [], read: 403, write: 403 },
    { permissions: ['orders:write'], read: 403, write: 403 },
    { permissions: ['products:read'], read: 200, write: 403 },
    { permissions: ['products:write'], read: 200, write: 200 },
  ])('$permissions: read $read, write $write', async ({ permissions, read, write }) => {
    vi.mocked(loadUser).mockResolvedValue({ ...user, permissions });
    expect((await request('GET', '/read', { token: 't' })).status).toBe(read);
    expect((await request('GET', '/write', { token: 't' })).status).toBe(write);
  });

  it('returns 401, not 403, when signed out', async () => {
    expect((await request('GET', '/write')).status).toBe(401);
  });
});
