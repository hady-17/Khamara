import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Profile } from '@abaya/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { verifyAccessToken } from '../lib/access-token';
import * as categoryAdmin from '../modules/category/category.admin.service';
import * as productAdmin from '../modules/product/product.admin.service';
import { loadUser } from '../modules/user/user.service';

// Who may do what. The services are mocked, so no database is needed.
vi.mock('../lib/access-token');
vi.mock('../modules/user/user.service');
vi.mock('../modules/category/category.service');
vi.mock('../modules/category/category.admin.service');
vi.mock('../modules/product/product.admin.service');
vi.mock('../modules/inventory/inventory.service');

const ID = '7d0f3c52-6a0b-4b58-9a3e-0d6c3c1f2a11';
const ID2 = '7d0f3c52-6a0b-4b58-9a3e-0d6c3c1f2a12';

const signInAs = (permissions: string[]) => {
  const user: Profile = {
    id: ID,
    email: null,
    phone: null,
    fullName: 'A',
    preferredLocale: 'ar',
    permissions,
  };
  vi.mocked(verifyAccessToken).mockResolvedValue({ userId: ID, email: null, metadata: {} });
  vi.mocked(loadUser).mockResolvedValue(user);
};

let server: Server;
const send = async (method: string, path: string, body?: object, token = 't') => {
  const { port } = server.address() as AddressInfo;
  const res = await fetch(`http://127.0.0.1:${port}/api/admin${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'test-agent',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  return res.status;
};

beforeAll(async () => {
  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
});
afterAll(() => new Promise((resolve) => server.close(resolve)));
beforeEach(() => {
  vi.resetAllMocks();
});

const READS: [string, string][] = [
  ['GET', '/products'],
  ['GET', `/products/${ID}`],
  ['GET', '/categories'],
  ['GET', '/inventory'],
];
const WRITES: [string, string][] = [
  ['POST', '/products'],
  ['PATCH', `/products/${ID}`],
  ['DELETE', `/products/${ID}`],
  ['POST', `/products/${ID}/variants`],
  ['PATCH', `/products/${ID}/variants/${ID2}`],
  ['DELETE', `/products/${ID}/variants/${ID2}`],
  ['POST', `/products/${ID}/images`],
  ['POST', `/products/${ID}/images/upload`],
  ['PATCH', `/products/${ID}/images/${ID2}`],
  ['DELETE', `/products/${ID}/images/${ID2}`],
  ['POST', '/categories'],
  ['PATCH', `/categories/${ID}`],
  ['DELETE', `/categories/${ID}`],
  ['PATCH', `/inventory/${ID}`],
];

describe('admin access', () => {
  it.each([...READS, ...WRITES])(
    '%s %s is closed to visitors and customers',
    async (method, path) => {
      expect(await send(method, path, undefined, '')).toBe(401);
      signInAs([]);
      expect(await send(method, path)).toBe(403);
    },
  );

  it.each(WRITES)('%s %s needs more than read permission', async (method, path) => {
    signInAs(['products:read', 'categories:read', 'inventory:read']);
    expect(await send(method, path)).toBe(403);
  });

  it('keeps products and categories permissions separate', async () => {
    signInAs(['categories:write']);
    expect(await send('DELETE', `/categories/${ID}`)).toBe(204);
    expect(await send('DELETE', `/products/${ID}`)).toBe(403);
    expect(productAdmin.deleteProduct).not.toHaveBeenCalled();
  });
});

describe('request body errors', () => {
  beforeEach(() => signInAs(['products:write']));

  it('answers an oversized body with 413 and a wrong file type with 415', async () => {
    expect(await send('PATCH', `/products/${ID}`, { nameEn: 'x'.repeat(2_000_000) })).toBe(413);
    expect(await send('POST', `/products/${ID}/images/upload`, {})).toBe(415);
    expect(productAdmin.uploadImage).not.toHaveBeenCalled();
  });

  it('answers a malformed URL with 400', async () => {
    expect(await send('GET', '/products/%zz')).toBe(400);
  });
});

describe('admin changes', () => {
  beforeEach(() => signInAs(['products:write', 'categories:write']));

  it('passes on only the fields that were sent, and who sent them', async () => {
    expect(await send('PATCH', `/products/${ID}`, { nameEn: 'New' })).toBe(200);
    expect(productAdmin.updateProduct).toHaveBeenCalledWith(
      ID,
      { nameEn: 'New' },
      expect.objectContaining({ adminId: ID, userAgent: 'test-agent' }),
    );
  });

  it('rejects invalid input before the service', async () => {
    expect(await send('PATCH', `/products/${ID}`, {})).toBe(400);
    expect(await send('PATCH', '/products/abc', { nameEn: 'New' })).toBe(400);
    expect(await send('POST', `/products/${ID}/images`, { url: 'javascript:alert(1)' })).toBe(400);
    expect(await send('POST', '/categories', { slug: 'Bad Slug' })).toBe(400);
    expect(productAdmin.updateProduct).not.toHaveBeenCalled();
    expect(productAdmin.addImage).not.toHaveBeenCalled();
    expect(categoryAdmin.createCategory).not.toHaveBeenCalled();
  });
});
