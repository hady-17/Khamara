import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { ApiError, Profile, Role, StaffMember } from '@abaya/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { verifyAccessToken } from '../lib/access-token';
import { HttpError } from '../lib/http-error';
import * as roles from '../modules/role/role.service';
import * as staff from '../modules/staff/staff.service';
import { loadUser } from '../modules/user/user.service';

vi.mock('../lib/access-token');
vi.mock('../modules/user/user.service');
vi.mock('../modules/role/role.service');
vi.mock('../modules/staff/staff.service');

const ID = '7d0f3c52-6a0b-4b58-9a3e-0d6c3c1f2a11';
const ROLE_ID = '7d0f3c52-6a0b-4b58-9a3e-000000000001';
const USER_ID = '7d0f3c52-6a0b-4b58-9a3e-000000000002';

const user = (permissions: string[]): Profile => ({
  id: ID,
  email: null,
  phone: null,
  fullName: 'Admin',
  preferredLocale: 'ar',
  permissions,
});
const role: Role = {
  id: ROLE_ID,
  name: 'Packer',
  permissions: ['orders:read'],
  isSystem: false,
  userCount: 0,
};
const member: StaffMember = {
  id: USER_ID,
  fullName: 'Sami',
  email: 'sami@example.com',
  phone: null,
  role: { id: ROLE_ID, name: 'Packer' },
  isActive: true,
  hasPin: false,
  createdAt: '2026-12-23T00:00:00.000Z',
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
const code = (res: { body: unknown }) => (res.body as ApiError).error.code;

beforeAll(async () => {
  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
});
afterAll(() => new Promise((resolve) => server.close(resolve)));
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(verifyAccessToken).mockResolvedValue({ userId: ID, email: null, metadata: {} });
  vi.mocked(loadUser).mockResolvedValue(user(['roles:write', 'users:write']));
  vi.mocked(roles.listRoles).mockResolvedValue([role]);
  vi.mocked(roles.createRole).mockResolvedValue(role);
  vi.mocked(roles.updateRole).mockResolvedValue(role);
  vi.mocked(roles.deleteRole).mockResolvedValue();
  vi.mocked(staff.listStaff).mockResolvedValue([member]);
  vi.mocked(staff.grantRole).mockResolvedValue(member);
  vi.mocked(staff.updateStaff).mockResolvedValue(member);
  vi.mocked(staff.revokeStaff).mockResolvedValue();
});

describe('/admin/roles', () => {
  const body = { name: 'Packer', permissions: ['orders:read'], pin: '1234' };

  it('needs roles:read to list and roles:write to change', async () => {
    vi.mocked(loadUser).mockResolvedValue(user(['roles:read']));
    expect((await send('GET', '/admin/roles')).status).toBe(200);
    expect((await send('POST', '/admin/roles', body)).status).toBe(403);
    expect(
      (await send('PATCH', `/admin/roles/${ROLE_ID}`, { name: 'X', pin: '1234' })).status,
    ).toBe(403);
    expect((await send('DELETE', `/admin/roles/${ROLE_ID}`, { pin: '1234' })).status).toBe(403);
    vi.mocked(loadUser).mockResolvedValue(user([]));
    expect((await send('GET', '/admin/roles')).status).toBe(403);
  });

  it('lists roles', async () => {
    expect((await send('GET', '/admin/roles')).body).toEqual({ data: [role] });
  });

  it('creates a role', async () => {
    expect((await send('POST', '/admin/roles', body)).status).toBe(201);
    expect(vi.mocked(roles.createRole).mock.calls[0]?.[0]).toEqual(body);
  });

  it.each([
    ['no PIN', { name: 'X', permissions: ['orders:read'] }],
    ['no permissions', { ...body, permissions: [] }],
    ['a permission that does not exist', { ...body, permissions: ['orders:delete'] }],
    ['an empty name', { ...body, name: '' }],
  ])('refuses a role with %s', async (_name, bad) => {
    expect((await send('POST', '/admin/roles', bad)).status).toBe(400);
    expect(roles.createRole).not.toHaveBeenCalled();
  });

  it('changes the name or the permissions', async () => {
    expect(
      (await send('PATCH', `/admin/roles/${ROLE_ID}`, { name: 'Packers', pin: '1234' })).status,
    ).toBe(200);
    expect(vi.mocked(roles.updateRole).mock.calls[0]?.[1]).toEqual({
      name: 'Packers',
      pin: '1234',
    });
  });

  it('refuses a change that changes nothing, or has no PIN', async () => {
    expect((await send('PATCH', `/admin/roles/${ROLE_ID}`, { pin: '1234' })).status).toBe(400);
    expect((await send('PATCH', `/admin/roles/${ROLE_ID}`, { name: 'X' })).status).toBe(400);
    expect(roles.updateRole).not.toHaveBeenCalled();
  });

  it('deletes with the PIN, and not without', async () => {
    expect((await send('DELETE', `/admin/roles/${ROLE_ID}`, { pin: '1234' })).status).toBe(204);
    expect((await send('DELETE', `/admin/roles/${ROLE_ID}`, {})).status).toBe(400);
    expect(roles.deleteRole).toHaveBeenCalledTimes(1);
  });

  it('passes on the rules as 403 and 409', async () => {
    vi.mocked(roles.createRole).mockRejectedValue(new HttpError(403, 'CANNOT_GRANT', 'x'));
    const denied = await send('POST', '/admin/roles', body);
    expect([denied.status, code(denied)]).toEqual([403, 'CANNOT_GRANT']);
    vi.mocked(roles.deleteRole).mockRejectedValue(new HttpError(409, 'ROLE_IN_USE', 'x'));
    expect((await send('DELETE', `/admin/roles/${ROLE_ID}`, { pin: '1234' })).status).toBe(409);
  });
});

describe('/admin/users', () => {
  const grant = { email: 'Sami@Example.com', roleId: ROLE_ID, pin: '1234' };

  it('needs users:read to list and users:write to change', async () => {
    vi.mocked(loadUser).mockResolvedValue(user(['users:read']));
    expect((await send('GET', '/admin/users')).status).toBe(200);
    expect((await send('POST', '/admin/users', grant)).status).toBe(403);
    expect(
      (await send('PATCH', `/admin/users/${USER_ID}`, { isActive: false, pin: '1234' })).status,
    ).toBe(403);
    expect((await send('DELETE', `/admin/users/${USER_ID}`, { pin: '1234' })).status).toBe(403);
    vi.mocked(loadUser).mockResolvedValue(user(['roles:write']));
    expect((await send('GET', '/admin/users')).status).toBe(403);
  });

  it('lists admin accounts', async () => {
    expect((await send('GET', '/admin/users')).body).toEqual({ data: [member] });
  });

  it('gives a role to an email, in lower case', async () => {
    expect((await send('POST', '/admin/users', grant)).status).toBe(201);
    expect(vi.mocked(staff.grantRole).mock.calls[0]?.[0]).toMatchObject({
      email: 'sami@example.com',
    });
  });

  it.each([
    ['a bad email', { ...grant, email: 'nope' }],
    ['a role that is not an id', { ...grant, roleId: 'admin' }],
    ['no PIN', { email: 'a@example.com', roleId: ROLE_ID }],
  ])('refuses %s', async (_name, bad) => {
    expect((await send('POST', '/admin/users', bad)).status).toBe(400);
    expect(staff.grantRole).not.toHaveBeenCalled();
  });

  it('changes the role or switches the account off', async () => {
    expect(
      (await send('PATCH', `/admin/users/${USER_ID}`, { isActive: false, pin: '1234' })).status,
    ).toBe(200);
    expect(
      (await send('PATCH', `/admin/users/${USER_ID}`, { roleId: ROLE_ID, pin: '1234' })).status,
    ).toBe(200);
  });

  it('refuses a change that changes nothing', async () => {
    expect((await send('PATCH', `/admin/users/${USER_ID}`, { pin: '1234' })).status).toBe(400);
    expect(staff.updateStaff).not.toHaveBeenCalled();
  });

  it('takes the role away with the PIN', async () => {
    expect((await send('DELETE', `/admin/users/${USER_ID}`, { pin: '1234' })).status).toBe(204);
    expect((await send('DELETE', `/admin/users/${USER_ID}`)).status).toBe(400);
  });

  it('passes on the rules as 409', async () => {
    for (const rule of ['LAST_OWNER', 'SELF_CHANGE', 'ALREADY_STAFF']) {
      vi.mocked(staff.updateStaff).mockRejectedValue(new HttpError(409, rule, 'x'));
      const res = await send('PATCH', `/admin/users/${USER_ID}`, { isActive: false, pin: '1234' });
      expect([res.status, code(res)]).toEqual([409, rule]);
    }
  });
});
