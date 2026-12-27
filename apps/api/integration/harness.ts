/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment -- the responses are checked by the assertions in the tests */
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { prisma } from '@abaya/db';
import { ALL_PERMISSIONS } from '@abaya/shared';
import { exportJWK, generateKeyPair, SignJWT, type CryptoKey } from 'jose';
import { afterAll, beforeAll } from 'vitest';
import { hashPin } from '../src/lib/pin';

export { prisma };
export const enabled = Boolean(process.env.TEST_DATABASE_URL);
export const PIN = '1234';

const JWKS_PORT = 47777;
let jwks: Server;
let app: Server;
let signingKey: CryptoKey;
let base = '';

/** Starts the API and a key server (so the tests can sign their own tokens). Call once per file. */
export function useApi() {
  beforeAll(async () => {
    const { publicKey, privateKey } = await generateKeyPair('ES256');
    signingKey = privateKey;
    const jwk = { ...(await exportJWK(publicKey)), alg: 'ES256' };
    jwks = createServer((_req, res) => {
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ keys: [jwk] }));
    }).listen(JWKS_PORT);
    const { createApp } = await import('../src/app');
    app = createApp().listen(0);
    await new Promise((resolve) => app.once('listening', resolve));
    base = `http://127.0.0.1:${(app.address() as AddressInfo).port}/api`;
  });
  afterAll(async () => {
    await new Promise((resolve) => app.close(resolve));
    await new Promise((resolve) => jwks.close(resolve));
    await prisma.$disconnect();
  });
}

export const tokenFor = (userId: string) =>
  new SignJWT({})
    .setProtectedHeader({ alg: 'ES256' })
    .setIssuer(`http://localhost:${JWKS_PORT}/auth/v1`)
    .setAudience('authenticated')
    .setSubject(userId)
    .setExpirationTime('1h')
    .sign(signingKey);

export type Res = { status: number; body: any; data: any; code: string | undefined };

export async function api(
  method: string,
  path: string,
  o: { as?: string; body?: unknown; session?: string } = {},
): Promise<Res> {
  const res = await fetch(base + path, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(o.as ? { authorization: `Bearer ${await tokenFor(o.as)}` } : {}),
      ...(o.session ? { 'x-cart-session': o.session } : {}),
    },
    body: o.body === undefined ? undefined : JSON.stringify(o.body),
  });
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  return { status: res.status, body, data: body?.data, code: body?.error?.code };
}

// ---------- a small store to work in ----------

const id = (n: number) => `7d0f3c52-6a0b-4b58-9a3e-0d6c3c1f${String(n).padStart(4, '0')}`;
export const ids = {
  admin: id(1),
  sara: id(2),
  lina: id(3),
  zone: 'a0000000-0000-4000-8000-000000000001',
};

export async function makeUser(name: string, n: number, role?: { id: string }, withPin = false) {
  return prisma.user.create({
    data: {
      id: id(n),
      fullName: name,
      email: `${name.toLowerCase().replace(/\W+/g, '.')}@example.com`,
      phone: `+9617100${String(n).padStart(4, '0')}`,
      roleGroupId: role?.id,
      pinHash: withPin ? await hashPin(PIN) : null,
    },
  });
}

export async function seed() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE users, categories, shipping_zones, store_config, carts, orders, role_groups, audit_logs RESTART IDENTITY CASCADE',
  );
  await prisma.storeConfig.create({ data: { id: 1 } });
  const zone = await prisma.shippingZone.create({
    data: {
      id: ids.zone,
      nameEn: 'Beirut',
      nameAr: 'بيروت',
      regions: ['Beirut'],
      fee: 300,
      estDays: 1,
      sortOrder: 0,
    },
  });
  const category = await prisma.category.create({
    data: { slug: 'abayas', nameEn: 'Abayas', nameAr: 'عبايات' },
  });
  const product = await prisma.product.create({
    data: {
      slug: 'classic',
      nameEn: 'Classic',
      nameAr: 'كلاسيك',
      categoryId: category.id,
      basePrice: 5000,
    },
  });
  const variant = async (sku: string, size: string, color: string, stock: number) => {
    const v = await prisma.variant.create({ data: { sku, size, color, productId: product.id } });
    await prisma.inventory.create({ data: { variantId: v.id, quantity: stock } });
    return v;
  };
  const red = await variant('R56', '56', 'Red', 10);
  const yellow = await variant('Y55', '55', 'Yellow', 3);
  const owner = await prisma.roleGroup.create({
    data: { name: 'Owner', isSystem: true, permissions: [...ALL_PERMISSIONS] },
  });
  const admin = await makeUser('Admin', 1, owner, true);
  const sara = await makeUser('Sara', 2);
  const lina = await makeUser('Lina', 3);
  return { zone, category, product, red, yellow, owner, admin, sara, lina };
}
export type Seed = Awaited<ReturnType<typeof seed>>;

export const address = { region: 'Beirut', city: 'Beirut', line1: 'Hamra Street' };
export const contact = { fullName: 'Guest Buyer', phone: '03 123 456' };

export const stock = async (variantId: string) =>
  prisma.inventory.findFirstOrThrow({ where: { variantId } });

/** A guest puts pieces in a cart and orders them. */
export async function guestBuys(variantId: string, quantity = 1) {
  const add = await api('POST', '/cart/items', { body: { variantId, quantity } });
  if (add.status !== 201) return { add, order: undefined as Res | undefined };
  const order = await api('POST', '/checkout/guest', {
    body: { sessionId: add.data.sessionId, shippingZoneId: ids.zone, contact, address },
  });
  return { add, order };
}

/** A signed-in customer puts pieces in their cart and orders them. */
export async function customerBuys(
  userId: string,
  lines: { variantId: string; quantity: number }[],
) {
  for (const line of lines) await api('POST', '/cart/items', { as: userId, body: line });
  return api('POST', '/checkout', { as: userId, body: { shippingZoneId: ids.zone, address } });
}

export const advance = async (orderId: string, statuses: string[]) => {
  for (const status of statuses) {
    await api('PATCH', `/admin/orders/${orderId}/status`, { as: ids.admin, body: { status } });
  }
};
