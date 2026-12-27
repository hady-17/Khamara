import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';

// SEC-03: which client a rate limit counts must follow TRUST_PROXY, so a spoofed
// X-Forwarded-For can't make every request look like a new client.
vi.mock('../modules/auth/auth.service');

let server: Server | undefined;

/** A fresh app, built with this TRUST_PROXY (undefined: not set), whose logins all fail. */
async function start(trustProxy: string | undefined) {
  vi.resetModules();
  vi.stubEnv('TRUST_PROXY', trustProxy);
  const { HttpError } = await import('../lib/http-error');
  const authService = await import('../modules/auth/auth.service');
  vi.mocked(authService.login).mockRejectedValue(
    new HttpError(401, 'INVALID_CREDENTIALS', 'Wrong email or password'),
  );
  const { createApp } = await import('../app');
  server = createApp().listen(0);
  await new Promise((resolve) => server!.once('listening', resolve));
}

afterEach(async () => {
  vi.unstubAllEnvs();
  await new Promise((resolve) => (server ? server.close(resolve) : resolve(undefined)));
  server = undefined;
});

/** Statuses of 11 failed logins (the limit is 10), each claiming to come from `forwardedFor(i)`. */
async function elevenFailedLogins(forwardedFor: (i: number) => string) {
  const { port } = server!.address() as AddressInfo;
  const statuses: number[] = [];
  for (let i = 0; i < 11; i++) {
    const res = await fetch(`http://127.0.0.1:${port}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': forwardedFor(i) },
      body: JSON.stringify({ email: 'a@example.com', password: 'wrong-password' }),
    });
    statuses.push(res.status);
  }
  return statuses;
}

describe('trust proxy', () => {
  it('by default trusts one proxy: each forwarded client has its own limit', async () => {
    await start(undefined);
    const statuses = await elevenFailedLogins((i) => `203.0.113.${i + 1}`);
    expect(statuses.every((s) => s === 401)).toBe(true);
  });

  it('by default still limits one forwarded client', async () => {
    await start(undefined);
    const statuses = await elevenFailedLogins(() => '203.0.113.7');
    expect(statuses.at(-1)).toBe(429);
  });

  it('with TRUST_PROXY=0 ignores X-Forwarded-For, so spoofing it does not reset the limit', async () => {
    await start('0');
    const statuses = await elevenFailedLogins((i) => `203.0.113.${i + 1}`);
    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses.at(-1)).toBe(429);
  });

  it('refuses to start with an invalid TRUST_PROXY', async () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(() => {
      throw new Error('exit');
    });
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      vi.resetModules();
      vi.stubEnv('TRUST_PROXY', 'not a proxy!');
      await expect(import('../config/env')).rejects.toThrow('exit');
    } finally {
      exit.mockRestore();
      error.mockRestore();
    }
  });
});
