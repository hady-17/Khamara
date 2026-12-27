import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { adminRouter } from '../modules/admin/admin.router';
import { authenticate } from '../middleware/auth';

// ---------- every admin route is protected ----------

type Layer = {
  handle: ((...args: never[]) => unknown) & { stack?: Layer[]; permission?: string };
  route?: { path: string; methods: Record<string, boolean>; stack: Layer[] };
};

/** Every route in the admin router and the routers mounted under it. */
function routes(stack: Layer[], found: { where: string; handlers: Layer['handle'][] }[] = []) {
  for (const layer of stack) {
    if (layer.route) {
      const methods = Object.keys(layer.route.methods).join(',').toUpperCase();
      found.push({
        where: `${methods} ${layer.route.path}`,
        handlers: layer.route.stack.map((l) => l.handle),
      });
    } else if (layer.handle.stack) {
      routes(layer.handle.stack, found);
    }
  }
  return found;
}

describe('the admin API', () => {
  const stack = (adminRouter as unknown as { stack: Layer[] }).stack;
  const found = routes(stack);

  it('has routes to check (so this test can not pass by finding nothing)', () => {
    expect(found.length).toBeGreaterThanOrEqual(45);
  });

  it('signs the person in before anything else', () => {
    expect(stack[0]?.handle).toBe(authenticate);
  });

  it('asks every route for a permission, except changing your own PIN', () => {
    const open = found
      .filter((r) => !r.handlers.some((h) => typeof h.permission === 'string'))
      .map((r) => r.where);
    // PUT /api/admin/pin: any admin may set their own PIN; the route itself refuses accounts without a role.
    expect(open).toEqual(['PUT /']);
  });

  it('asks for a write permission on everything that changes something', () => {
    const weak = found
      .filter((r) => /^(POST|PATCH|PUT|DELETE)/.test(r.where))
      .filter((r) => r.handlers.some((h) => typeof h.permission === 'string'))
      .filter((r) => !r.handlers.some((h) => h.permission?.endsWith(':write')))
      .map((r) => r.where);
    expect(weak).toEqual([]);
  });
});

// ---------- errors do not give away how the server works ----------

describe('an unexpected error in production', () => {
  let server: Server;

  beforeAll(async () => {
    vi.resetModules();
    vi.stubEnv('NODE_ENV', 'production');
    const { default: express } = await import('express');
    const { errorHandler } = await import('../middleware/error-handler');
    const app = express();
    app.get('/boom', () => {
      throw new Error(
        'relation "orders" does not exist: SELECT * FROM orders WHERE token = secret',
      );
    });
    app.use(errorHandler);
    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
  });
  afterAll(async () => {
    vi.unstubAllEnvs();
    await new Promise((resolve) => server.close(resolve));
  });

  it('says only that something went wrong', async () => {
    const { port } = server.address() as AddressInfo;
    const res = await fetch(`http://127.0.0.1:${port}/boom`);
    const text = await res.text();
    expect(res.status).toBe(500);
    expect(JSON.parse(text)).toMatchObject({
      error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' },
    });
    expect(text).not.toMatch(/orders|SELECT|secret|at .*\.ts/);
  });
});
