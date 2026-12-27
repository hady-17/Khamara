import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Address, ApiError, Profile } from '@abaya/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { verifyAccessToken } from '../lib/access-token';
import { HttpError } from '../lib/http-error';
import { setPin } from '../modules/admin/pin.service';
import * as addresses from '../modules/user/address.service';
import { loadUser, updateProfile } from '../modules/user/user.service';

vi.mock('../lib/access-token');
vi.mock('../modules/user/user.service');
vi.mock('../modules/user/address.service');
vi.mock('../modules/admin/pin.service');

const ID = '7d0f3c52-6a0b-4b58-9a3e-0d6c3c1f2a11';
const ADDRESS_ID = '7d0f3c52-6a0b-4b58-9a3e-000000000001';

const user = (permissions: string[] = []): Profile => ({
  id: ID,
  email: 'a@example.com',
  phone: '+96171000111',
  fullName: 'Rana',
  preferredLocale: 'ar',
  permissions,
});
const address: Address = {
  id: ADDRESS_ID,
  label: 'Home',
  line1: 'Hamra St',
  line2: null,
  city: 'Beirut',
  region: 'Beirut',
  isDefault: true,
};
const input = { label: 'Home', line1: 'Hamra St', city: 'Beirut', region: 'Beirut' };

let server: Server;
const send = async (method: string, path: string, o: { body?: object; token?: string } = {}) => {
  const { port } = server.address() as AddressInfo;
  const res = await fetch(`http://127.0.0.1:${port}/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(o.token && { Authorization: `Bearer ${o.token}` }),
    },
    body: o.body && JSON.stringify(o.body),
  });
  const text = await res.text();
  return { status: res.status, body: (text ? JSON.parse(text) : null) as unknown };
};
const code = (res: { body: unknown }) => (res.body as ApiError).error.code;

beforeAll(async () => {
  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
});
afterAll(() => new Promise((resolve) => server.close(resolve)));
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(verifyAccessToken).mockResolvedValue({ userId: ID, email: null, metadata: {} });
  vi.mocked(loadUser).mockResolvedValue(user());
  vi.mocked(updateProfile).mockResolvedValue(user());
  vi.mocked(addresses.listAddresses).mockResolvedValue([address]);
  vi.mocked(addresses.createAddress).mockResolvedValue(address);
  vi.mocked(addresses.updateAddress).mockResolvedValue(address);
  vi.mocked(addresses.deleteAddress).mockResolvedValue();
});

describe('PATCH /account/profile', () => {
  it('needs a signed-in customer', async () => {
    expect((await send('PATCH', '/account/profile', { body: { fullName: 'X' } })).status).toBe(401);
  });

  it('changes the name, the phone and the language, with the phone in +961 form', async () => {
    const res = await send('PATCH', '/account/profile', {
      token: 't',
      body: { fullName: 'Rana K', phone: '03 123 456', preferredLocale: 'en' },
    });
    expect(res.status).toBe(200);
    expect(updateProfile).toHaveBeenCalledWith(ID, {
      fullName: 'Rana K',
      phone: '+9613123456',
      preferredLocale: 'en',
    });
  });

  it('ignores fields a customer must not set: role, active, email, permissions', async () => {
    const res = await send('PATCH', '/account/profile', {
      token: 't',
      body: {
        fullName: 'Rana K',
        roleGroupId: '7d0f3c52-6a0b-4b58-9a3e-000000000009',
        isActive: false,
        email: 'someone-else@example.com',
        permissions: ['orders:write'],
        pinHash: 'x',
      },
    });
    expect(res.status).toBe(200);
    expect(updateProfile).toHaveBeenCalledWith(ID, { fullName: 'Rana K' });
  });

  it('only changes what was sent', async () => {
    await send('PATCH', '/account/profile', { token: 't', body: { fullName: 'Rana K' } });
    expect(updateProfile).toHaveBeenCalledWith(ID, { fullName: 'Rana K' });
  });

  it.each([
    ['a phone that is not Lebanese', { phone: '12345' }],
    ['an empty name', { fullName: '' }],
    ['an unknown language', { preferredLocale: 'fr' }],
  ])('refuses %s', async (_name, body) => {
    expect((await send('PATCH', '/account/profile', { token: 't', body })).status).toBe(400);
    expect(updateProfile).not.toHaveBeenCalled();
  });

  it('says when the phone belongs to someone else', async () => {
    vi.mocked(updateProfile).mockRejectedValue(
      HttpError.conflict('That phone number belongs to another account'),
    );
    const res = await send('PATCH', '/account/profile', {
      token: 't',
      body: { phone: '03 123 456' },
    });
    expect(res.status).toBe(409);
  });
});

describe('/account/addresses', () => {
  it('lists the customer’s own addresses', async () => {
    const res = await send('GET', '/account/addresses', { token: 't' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: [address] });
    expect(addresses.listAddresses).toHaveBeenCalledWith(ID);
  });

  it('adds one', async () => {
    const res = await send('POST', '/account/addresses', { token: 't', body: input });
    expect(res.status).toBe(201);
    expect(vi.mocked(addresses.createAddress).mock.calls[0]?.[0]).toBe(ID);
  });

  it('never takes the owner of an address from the request', async () => {
    await send('POST', '/account/addresses', {
      token: 't',
      body: { ...input, userId: '7d0f3c52-6a0b-4b58-9a3e-000000000009', id: ADDRESS_ID },
    });
    const [owner, created] = vi.mocked(addresses.createAddress).mock.calls[0]!;
    expect(owner).toBe(ID);
    expect(created).not.toHaveProperty('userId');
    expect(created).not.toHaveProperty('id');
  });

  it.each([
    ['an unknown region', { ...input, region: 'Mars' }],
    ['no street', { ...input, line1: '' }],
    ['no city', { label: 'Home', line1: 'x', region: 'Beirut' }],
  ])('refuses an address with %s', async (_name, body) => {
    expect((await send('POST', '/account/addresses', { token: 't', body })).status).toBe(400);
    expect(addresses.createAddress).not.toHaveBeenCalled();
  });

  it('changes one, by id', async () => {
    const res = await send('PATCH', `/account/addresses/${ADDRESS_ID}`, {
      token: 't',
      body: { city: 'Saida', isDefault: true },
    });
    expect(res.status).toBe(200);
    expect(addresses.updateAddress).toHaveBeenCalledWith(ID, ADDRESS_ID, {
      city: 'Saida',
      isDefault: true,
    });
  });

  it('does not reset fields a change leaves out', async () => {
    await send('PATCH', `/account/addresses/${ADDRESS_ID}`, {
      token: 't',
      body: { city: 'Saida' },
    });
    expect(addresses.updateAddress).toHaveBeenCalledWith(ID, ADDRESS_ID, { city: 'Saida' });
  });

  it('removes one with 204', async () => {
    const res = await send('DELETE', `/account/addresses/${ADDRESS_ID}`, { token: 't' });
    expect(res.status).toBe(204);
    expect(addresses.deleteAddress).toHaveBeenCalledWith(ID, ADDRESS_ID);
  });

  it('refuses an id that is not an id', async () => {
    expect((await send('DELETE', '/account/addresses/nope', { token: 't' })).status).toBe(400);
  });

  it('passes on "not yours" as 404', async () => {
    vi.mocked(addresses.deleteAddress).mockRejectedValue(HttpError.notFound());
    const res = await send('DELETE', `/account/addresses/${ADDRESS_ID}`, { token: 't' });
    expect(res.status).toBe(404);
    expect(code(res)).toBe('NOT_FOUND');
  });
});

describe('PUT /admin/pin', () => {
  it('needs a role', async () => {
    const res = await send('PUT', '/admin/pin', { token: 't', body: { pin: '1234' } });
    expect(res.status).toBe(403);
    expect(setPin).not.toHaveBeenCalled();
  });

  it('sets the PIN for the signed-in admin', async () => {
    vi.mocked(loadUser).mockResolvedValue(user(['orders:read']));
    const res = await send('PUT', '/admin/pin', { token: 't', body: { pin: '1234' } });
    expect(res.status).toBe(204);
    expect(vi.mocked(setPin).mock.calls[0]?.[0]).toBe(ID);
    expect(vi.mocked(setPin).mock.calls[0]?.[1]).toEqual({ pin: '1234' });
  });

  it('changes it with the current one', async () => {
    vi.mocked(loadUser).mockResolvedValue(user(['orders:read']));
    const res = await send('PUT', '/admin/pin', {
      token: 't',
      body: { pin: '5678', currentPin: '1234' },
    });
    expect(res.status).toBe(204);
  });

  it.each([
    ['a short PIN', { pin: '12' }],
    ['letters', { pin: 'abcd' }],
    ['a short current PIN', { pin: '1234', currentPin: '1' }],
  ])('refuses %s', async (_name, body) => {
    vi.mocked(loadUser).mockResolvedValue(user(['orders:read']));
    expect((await send('PUT', '/admin/pin', { token: 't', body })).status).toBe(400);
    expect(setPin).not.toHaveBeenCalled();
  });
});
