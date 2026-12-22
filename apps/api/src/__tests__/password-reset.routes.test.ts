import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { ApiError, AuthSession } from '@abaya/shared';
import type { RequestHandler } from 'express';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { HttpError } from '../lib/http-error';
import * as authService from '../modules/auth/auth.service';

vi.mock('../modules/auth/auth.service');
// Ten requests per window is the real limit; this file makes more than that.
vi.mock('../config/rate-limit', () => {
  const pass: RequestHandler = (_req, _res, next) => next();
  return { apiLimiter: pass, authLimiter: pass, loginLimiter: pass, checkoutLimiter: pass };
});

const session: AuthSession = {
  accessToken: 'at',
  refreshToken: 'rt',
  expiresAt: '2030-01-01T00:00:00Z',
  user: {
    id: '7d0f3c52-6a0b-4b58-9a3e-0d6c3c1f2a11',
    email: 'a@example.com',
    phone: null,
    fullName: 'A',
    preferredLocale: 'ar',
    permissions: [],
  },
};

let server: Server;
const post = async (path: string, body: object) => {
  const { port } = server.address() as AddressInfo;
  const res = await fetch(`http://127.0.0.1:${port}/api/auth${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  return {
    status: res.status,
    cache: res.headers.get('cache-control'),
    body: (text ? JSON.parse(text) : null) as unknown,
  };
};

beforeAll(async () => {
  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
});
afterAll(() => new Promise((resolve) => server.close(resolve)));
beforeEach(() => vi.resetAllMocks());

describe('POST /auth/forgot-password', () => {
  it('sends the email and answers 204 with nothing to read', async () => {
    const res = await post('/forgot-password', { email: 'a@example.com', locale: 'en' });
    expect(res.status).toBe(204);
    expect(authService.forgotPassword).toHaveBeenCalledWith({
      email: 'a@example.com',
      locale: 'en',
    });
  });

  it('works without a locale', async () => {
    expect((await post('/forgot-password', { email: 'a@example.com' })).status).toBe(204);
  });

  it.each([
    ['a bad email', { email: 'nope' }],
    ['no email', {}],
    ['an unknown locale', { email: 'a@example.com', locale: 'fr' }],
  ])('refuses %s', async (_name, body) => {
    expect((await post('/forgot-password', body)).status).toBe(400);
    expect(authService.forgotPassword).not.toHaveBeenCalled();
  });

  it('passes on the email provider limit', async () => {
    vi.mocked(authService.forgotPassword).mockRejectedValue(
      new HttpError(429, 'TOO_MANY_REQUESTS', 'Too many attempts, try again later'),
    );
    const res = await post('/forgot-password', { email: 'a@example.com' });
    expect(res.status).toBe(429);
    expect((res.body as ApiError).error.code).toBe('TOO_MANY_REQUESTS');
  });
});

describe('POST /auth/reset-password', () => {
  const body = { tokenHash: 'abc123', password: 'a-new-password' };

  it('returns a new session, never cached', async () => {
    vi.mocked(authService.resetPassword).mockResolvedValue(session);
    const res = await post('/reset-password', body);
    expect(res.status).toBe(200);
    expect(res.cache).toBe('no-store');
    expect(res.body).toEqual({ data: session });
    expect(authService.resetPassword).toHaveBeenCalledWith(body);
  });

  it('says when the link is no good', async () => {
    vi.mocked(authService.resetPassword).mockRejectedValue(
      new HttpError(400, 'INVALID_RESET_LINK', 'This reset link is invalid or has expired'),
    );
    const res = await post('/reset-password', body);
    expect(res.status).toBe(400);
    expect((res.body as ApiError).error.code).toBe('INVALID_RESET_LINK');
  });

  it.each([
    ['a short password', { ...body, password: 'short' }],
    ['a password over 72 characters', { ...body, password: 'x'.repeat(73) }],
    ['no token', { password: body.password }],
    ['an empty token', { ...body, tokenHash: '' }],
  ])('refuses %s', async (_name, bad) => {
    expect((await post('/reset-password', bad)).status).toBe(400);
    expect(authService.resetPassword).not.toHaveBeenCalled();
  });
});
