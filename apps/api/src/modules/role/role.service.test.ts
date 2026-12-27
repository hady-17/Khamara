import { ALL_PERMISSIONS } from '@abaya/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Actor } from '../../lib/audit';
import { HttpError } from '../../lib/http-error';
import { deleteRole, updateRole } from './role.service';

// The rules live in the service, so it runs against a stand-in transaction: no database.
const tx = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  roleGroup: { findUnique: vi.fn(), update: vi.fn(), delete: vi.fn() },
  auditLog: { create: vi.fn() },
}));
vi.mock('@abaya/db', () => ({
  Prisma: { PrismaClientKnownRequestError: class extends Error {} },
  prisma: { $transaction: (run: (t: typeof tx) => Promise<unknown>) => run(tx) },
}));
vi.mock('../../lib/pin', () => ({ verifyPin: vi.fn().mockResolvedValue(undefined) }));

const ROLE_ID = '7d0f3c52-6a0b-4b58-9a3e-000000000001';
const actor: Actor = { adminId: 'admin', ip: null, userAgent: null, requestId: 'r' };
const MANAGER = ['roles:write', 'products:write'];

const roleRow = (permissions: string[]) => ({
  id: ROLE_ID,
  name: 'Finance',
  permissions,
  isSystem: false,
  _count: { users: 0 },
});

/** The signed-in admin holds `held`; the role being changed has `rolePermissions`. */
function given(held: readonly string[], rolePermissions: string[]) {
  tx.user.findUnique.mockResolvedValue({ roleGroup: { permissions: held } });
  tx.roleGroup.findUnique.mockResolvedValue(roleRow(rolePermissions));
  tx.roleGroup.update.mockImplementation(({ data }: { data: { permissions?: string[] } }) =>
    Promise.resolve(roleRow(data.permissions ?? rolePermissions)),
  );
  tx.roleGroup.delete.mockResolvedValue(roleRow(rolePermissions));
}

const codeOf = async (attempt: Promise<unknown>) => {
  try {
    await attempt;
    return 'OK';
  } catch (err) {
    return err instanceof HttpError ? err.code : 'UNEXPECTED';
  }
};

beforeEach(() => {
  vi.clearAllMocks();
  tx.auditLog.create.mockResolvedValue({});
});

describe('changing a role', () => {
  it('works for a role within what the admin holds', async () => {
    given(MANAGER, ['products:read']);
    const update = updateRole(ROLE_ID, { permissions: ['products:write'], pin: '1234' }, actor);
    expect(await codeOf(update)).toBe('OK');
    expect(tx.roleGroup.update).toHaveBeenCalled();
  });

  it('works for the Owner, who holds everything', async () => {
    given(ALL_PERMISSIONS, ['orders:write', 'users:write']);
    const update = updateRole(ROLE_ID, { permissions: ['orders:read'], pin: '1234' }, actor);
    expect(await codeOf(update)).toBe('OK');
  });

  it('ignores old permission names that no longer exist', async () => {
    given(ALL_PERMISSIONS, ['orders:write', 'gift-cards:write']);
    expect(await codeOf(updateRole(ROLE_ID, { name: 'Other', pin: '1234' }, actor))).toBe('OK');
    expect(await codeOf(deleteRole(ROLE_ID, '1234', actor))).toBe('OK');
  });

  it('still refuses to give permissions the admin does not hold', async () => {
    given(MANAGER, ['products:read']);
    const update = updateRole(ROLE_ID, { permissions: ['orders:write'], pin: '1234' }, actor);
    expect(await codeOf(update)).toBe('CANNOT_GRANT');
    expect(tx.roleGroup.update).not.toHaveBeenCalled();
  });

  // SEC-04: a role stronger than the admin's own must be out of their reach.
  it('refuses to cut down a role with permissions the admin does not hold', async () => {
    given(MANAGER, ['orders:write', 'users:write']);
    const update = updateRole(ROLE_ID, { permissions: ['products:write'], pin: '1234' }, actor);
    expect(await codeOf(update)).toBe('CANNOT_GRANT');
    expect(tx.roleGroup.update).not.toHaveBeenCalled();
  });

  it('refuses to rename a role with permissions the admin does not hold', async () => {
    given(MANAGER, ['orders:write', 'users:write']);
    expect(await codeOf(updateRole(ROLE_ID, { name: 'Other', pin: '1234' }, actor))).toBe(
      'CANNOT_GRANT',
    );
    expect(tx.roleGroup.update).not.toHaveBeenCalled();
  });
});

describe('deleting a role', () => {
  it('works for a role within what the admin holds', async () => {
    given(MANAGER, ['products:read']);
    expect(await codeOf(deleteRole(ROLE_ID, '1234', actor))).toBe('OK');
    expect(tx.roleGroup.delete).toHaveBeenCalled();
  });

  it('works for the Owner', async () => {
    given(ALL_PERMISSIONS, ['orders:write', 'users:write']);
    expect(await codeOf(deleteRole(ROLE_ID, '1234', actor))).toBe('OK');
  });

  // SEC-04
  it('refuses a role with permissions the admin does not hold', async () => {
    given(MANAGER, ['orders:write', 'users:write']);
    expect(await codeOf(deleteRole(ROLE_ID, '1234', actor))).toBe('CANNOT_GRANT');
    expect(tx.roleGroup.delete).not.toHaveBeenCalled();
  });
});
