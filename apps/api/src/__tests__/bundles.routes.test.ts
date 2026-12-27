import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { AdminBundle, Bundle, Profile } from '@abaya/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { verifyAccessToken } from '../lib/access-token';
import { HttpError } from '../lib/http-error';
import * as adminService from '../modules/bundle/bundle.admin.service';
import * as service from '../modules/bundle/bundle.service';
import { loadUser } from '../modules/user/user.service';

vi.mock('../lib/access-token');
vi.mock('../modules/user/user.service');
vi.mock('../modules/bundle/bundle.service');
vi.mock('../modules/bundle/bundle.admin.service');

const ID = '7d0f3c52-6a0b-4b58-9a3e-0d6c3c1f2a11';
const BUNDLE_ID = '7d0f3c52-6a0b-4b58-9a3e-000000000001';
const A = '3f2b8c1e-7d4a-4b6e-9c2d-1a5e8f7b6c3d';
const B = '9a1d4c7e-2b3f-4e5a-8c6d-0f1e2d3c4b5a';

const user = (permissions: string[]): Profile => ({
  id: ID,
  email: null,
  phone: null,
  fullName: 'Admin',
  preferredLocale: 'ar',
  permissions,
});

const piece = (id: string, name: string) => ({
  quantity: 1,
  product: {
    id,
    slug: name.toLowerCase(),
    nameEn: name,
    nameAr: name,
    basePrice: 10_000,
    categoryId: A,
    images: [],
    inStock: true,
  },
});
const bundle: Bundle = {
  id: BUNDLE_ID,
  slug: 'eid-set',
  nameEn: 'Eid set',
  nameAr: 'طقم العيد',
  discountType: 'PERCENTAGE',
  discountValue: 10,
  items: [piece(A, 'Abaya'), piece(B, 'Scarf')],
  subtotal: 20_000,
  discount: 2_000,
  total: 18_000,
  inStock: true,
};
const adminBundle: AdminBundle = {
  ...bundle,
  items: bundle.items.map((item) => ({ ...item, productIsActive: true })),
  isActive: true,
  isVisible: true,
  createdAt: '2026-12-27T00:00:00.000Z',
  updatedAt: '2026-12-27T00:00:00.000Z',
};
const input = {
  slug: 'eid-set',
  nameEn: 'Eid set',
  nameAr: 'طقم العيد',
  discountType: 'PERCENTAGE',
  discountValue: 10,
  items: [{ productId: A }, { productId: B, quantity: 2 }],
};

let server: Server;
const send = async (method: string, path: string, body?: object) => {
  const { port } = server.address() as AddressInfo;
  const res = await fetch(`http://127.0.0.1:${port}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer t' },
    body: body && JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: (text ? JSON.parse(text) : null) as unknown };
};

beforeAll(async () => {
  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
});
afterAll(() => new Promise((resolve) => server.close(resolve)));
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(verifyAccessToken).mockResolvedValue({ userId: ID, email: null, metadata: {} });
  vi.mocked(loadUser).mockResolvedValue(user(['bundles:write']));
  vi.mocked(service.listBundles).mockResolvedValue([bundle]);
  vi.mocked(service.getBundleBySlug).mockResolvedValue(bundle);
  vi.mocked(adminService.listBundles).mockResolvedValue([adminBundle]);
  vi.mocked(adminService.getBundle).mockResolvedValue(adminBundle);
  vi.mocked(adminService.createBundle).mockResolvedValue(adminBundle);
  vi.mocked(adminService.updateBundle).mockResolvedValue(adminBundle);
  vi.mocked(adminService.deleteBundle).mockResolvedValue();
});

describe('GET /bundles', () => {
  it('lists the bundles on show, to anyone', async () => {
    const res = await send('GET', '/bundles');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: [bundle] });
  });

  it('shows one by its slug', async () => {
    const res = await send('GET', '/bundles/eid-set');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: bundle });
    expect(service.getBundleBySlug).toHaveBeenCalledWith('eid-set');
  });

  it('is 404 for one that is off or does not exist', async () => {
    vi.mocked(service.getBundleBySlug).mockRejectedValue(HttpError.notFound('Bundle not found'));
    expect((await send('GET', '/bundles/nope')).status).toBe(404);
  });

  it('is 400 for something that cannot be a slug', async () => {
    expect((await send('GET', '/bundles/Not_A_Slug')).status).toBe(400);
    expect(service.getBundleBySlug).not.toHaveBeenCalled();
  });
});

describe('/admin/bundles', () => {
  it('needs bundles:read to look and bundles:write to change', async () => {
    vi.mocked(loadUser).mockResolvedValue(user(['bundles:read']));
    expect((await send('GET', '/admin/bundles')).status).toBe(200);
    expect((await send('GET', `/admin/bundles/${BUNDLE_ID}`)).status).toBe(200);
    expect((await send('POST', '/admin/bundles', input)).status).toBe(403);
    expect((await send('PATCH', `/admin/bundles/${BUNDLE_ID}`, { nameEn: 'x' })).status).toBe(403);
    expect((await send('DELETE', `/admin/bundles/${BUNDLE_ID}`)).status).toBe(403);
    vi.mocked(loadUser).mockResolvedValue(user(['products:write']));
    expect((await send('GET', '/admin/bundles')).status).toBe(403);
  });

  it('lists every bundle, including ones that are off', async () => {
    const res = await send('GET', '/admin/bundles');
    expect(res.body).toEqual({ data: [adminBundle] });
  });

  it('is 400 for an id that is not one', async () => {
    expect((await send('GET', '/admin/bundles/abc')).status).toBe(400);
  });

  it('creates a bundle; a missing quantity means one and it is on', async () => {
    const res = await send('POST', '/admin/bundles', input);
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ data: adminBundle });
    expect(vi.mocked(adminService.createBundle).mock.calls[0]?.[0]).toMatchObject({
      isActive: true,
      items: [
        { productId: A, quantity: 1 },
        { productId: B, quantity: 2 },
      ],
    });
  });

  it.each([
    ['one product', { ...input, items: [{ productId: A }] }],
    ['the same product twice', { ...input, items: [{ productId: A }, { productId: A }] }],
    ['a percentage over 100', { ...input, discountValue: 150 }],
    ['no discount', { ...input, discountValue: 0 }],
    ['an unknown discount type', { ...input, discountType: 'FREE' }],
    ['a bad slug', { ...input, slug: 'Eid Set' }],
    [
      'too many of one product',
      { ...input, items: [{ productId: A, quantity: 11 }, { productId: B }] },
    ],
    ['no name', { ...input, nameEn: '' }],
  ])('refuses a bundle with %s', async (_name, bad) => {
    expect((await send('POST', '/admin/bundles', bad)).status).toBe(400);
    expect(adminService.createBundle).not.toHaveBeenCalled();
  });

  it('passes on a slug already used as 409', async () => {
    vi.mocked(adminService.createBundle).mockRejectedValue(HttpError.conflict('Already in use'));
    expect((await send('POST', '/admin/bundles', input)).status).toBe(409);
  });

  it('changes only what was sent, including switching it off', async () => {
    const res = await send('PATCH', `/admin/bundles/${BUNDLE_ID}`, { isActive: false });
    expect(res.status).toBe(200);
    expect(vi.mocked(adminService.updateBundle).mock.calls[0]?.slice(0, 2)).toEqual([
      BUNDLE_ID,
      { isActive: false },
    ]);
  });

  it('refuses an empty change, or a product list that is too short', async () => {
    expect((await send('PATCH', `/admin/bundles/${BUNDLE_ID}`, {})).status).toBe(400);
    const one = { items: [{ productId: A }] };
    expect((await send('PATCH', `/admin/bundles/${BUNDLE_ID}`, one)).status).toBe(400);
    expect(adminService.updateBundle).not.toHaveBeenCalled();
  });

  it('is 404 when the bundle is gone', async () => {
    vi.mocked(adminService.updateBundle).mockRejectedValue(HttpError.notFound('Bundle not found'));
    expect((await send('PATCH', `/admin/bundles/${BUNDLE_ID}`, { nameEn: 'x' })).status).toBe(404);
  });

  it('deletes a bundle', async () => {
    const res = await send('DELETE', `/admin/bundles/${BUNDLE_ID}`);
    expect(res.status).toBe(204);
    expect(vi.mocked(adminService.deleteBundle).mock.calls[0]?.[0]).toBe(BUNDLE_ID);
  });
});
