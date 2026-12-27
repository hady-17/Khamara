import { Prisma, prisma } from '@abaya/db';
import {
  isPermission,
  type Role,
  type createRoleSchema,
  type updateRoleSchema,
} from '@abaya/shared';
import type { z } from 'zod';
import { recordAudit, type Actor } from '../../lib/audit';
import { HttpError } from '../../lib/http-error';
import { verifyPin } from '../../lib/pin';
import { assertHolds, permissionsOf } from './access';

const include = { _count: { select: { users: true } } } satisfies Prisma.RoleGroupInclude;
type Row = Prisma.RoleGroupGetPayload<{ include: typeof include }>;

const toRole = (row: Row): Role => ({
  id: row.id,
  name: row.name,
  permissions: row.permissions,
  isSystem: row.isSystem,
  userCount: row._count.users,
});

/** Each permission once, in a steady order. */
const tidy = (permissions: string[]) => [...new Set(permissions)].sort();

const nameTaken = (err: unknown) =>
  err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002'
    ? new HttpError(409, 'NAME_TAKEN', 'Another role has this name')
    : err;

export async function listRoles(): Promise<Role[]> {
  const rows = await prisma.roleGroup.findMany({
    include,
    orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
  });
  return rows.map(toRole);
}

export async function createRole(
  { name, permissions, pin }: z.infer<typeof createRoleSchema>,
  actor: Actor,
): Promise<Role> {
  await verifyPin(actor.adminId, pin);
  try {
    const row = await prisma.$transaction(async (tx) => {
      assertHolds(await permissionsOf(tx, actor.adminId), permissions);
      const created = await tx.roleGroup.create({
        data: { name, permissions: tidy(permissions) },
        include,
      });
      await recordAudit(tx, actor, {
        action: 'role.create',
        entity: 'role',
        entityId: created.id,
        after: { name: created.name, permissions: created.permissions },
      });
      return created;
    });
    return toRole(row);
  } catch (err) {
    throw nameTaken(err);
  }
}

export async function updateRole(
  id: string,
  { name, permissions, pin }: z.infer<typeof updateRoleSchema>,
  actor: Actor,
): Promise<Role> {
  await verifyPin(actor.adminId, pin);
  try {
    const row = await prisma.$transaction(async (tx) => {
      const before = await tx.roleGroup.findUnique({ where: { id } });
      if (!before) throw HttpError.notFound();
      if (before.isSystem) throw new HttpError(409, 'ROLE_LOCKED', 'This built-in role is fixed');
      // A role stronger than the admin's own is out of their reach, as with admin accounts.
      const held = await permissionsOf(tx, actor.adminId);
      assertHolds(held, before.permissions.filter(isPermission));
      if (permissions) assertHolds(held, permissions);
      const updated = await tx.roleGroup.update({
        where: { id },
        data: { ...(name && { name }), ...(permissions && { permissions: tidy(permissions) }) },
        include,
      });
      await recordAudit(tx, actor, {
        action: 'role.update',
        entity: 'role',
        entityId: id,
        before: { name: before.name, permissions: before.permissions },
        after: { name: updated.name, permissions: updated.permissions },
      });
      return updated;
    });
    return toRole(row);
  } catch (err) {
    throw nameTaken(err);
  }
}

export async function deleteRole(id: string, pin: string, actor: Actor): Promise<void> {
  await verifyPin(actor.adminId, pin);
  await prisma.$transaction(async (tx) => {
    const role = await tx.roleGroup.findUnique({ where: { id }, include });
    if (!role) throw HttpError.notFound();
    if (role.isSystem) throw new HttpError(409, 'ROLE_LOCKED', 'This built-in role is fixed');
    assertHolds(await permissionsOf(tx, actor.adminId), role.permissions.filter(isPermission));
    if (role._count.users) {
      throw new HttpError(409, 'ROLE_IN_USE', 'Accounts still have this role. Move them first');
    }
    await tx.roleGroup.delete({ where: { id } });
    await recordAudit(tx, actor, {
      action: 'role.delete',
      entity: 'role',
      entityId: id,
      before: { name: role.name, permissions: role.permissions },
    });
  });
}
