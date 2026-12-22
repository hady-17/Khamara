import {
  OWNER_ROLE,
  type StaffMember,
  type grantRoleSchema,
  type updateStaffSchema,
} from '@abaya/shared';
import { prisma, type Prisma } from '@abaya/db';
import type { z } from 'zod';
import { recordAudit, type Actor } from '../../lib/audit';
import { HttpError } from '../../lib/http-error';
import { verifyPin } from '../../lib/pin';
import { assertHolds, permissionsOf } from '../role/access';

type Tx = Prisma.TransactionClient;
const include = { roleGroup: true } satisfies Prisma.UserInclude;
type Row = Prisma.UserGetPayload<{ include: typeof include }>;

const toStaff = (row: Row & { roleGroup: NonNullable<Row['roleGroup']> }): StaffMember => ({
  id: row.id,
  fullName: row.fullName,
  email: row.email,
  phone: row.phone,
  role: { id: row.roleGroup.id, name: row.roleGroup.name },
  isActive: row.isActive,
  hasPin: row.pinHash !== null,
  createdAt: row.createdAt.toISOString(),
});

const hasRole = (row: Row): row is Row & { roleGroup: NonNullable<Row['roleGroup']> } =>
  row.roleGroup !== null;

export async function listStaff(): Promise<StaffMember[]> {
  const rows = await prisma.user.findMany({
    where: { roleGroupId: { not: null } },
    include,
    orderBy: { createdAt: 'asc' },
  });
  return rows.filter(hasRole).map(toStaff);
}

/** An admin account that this admin is allowed to manage, or a 404. */
async function manageable(tx: Tx, id: string, actor: Actor) {
  if (id === actor.adminId) {
    throw new HttpError(409, 'SELF_CHANGE', 'Ask another admin to change your own account');
  }
  const target = await tx.user.findFirst({ where: { id, roleGroupId: { not: null } }, include });
  if (!target || !hasRole(target)) throw HttpError.notFound();
  assertHolds(await permissionsOf(tx, actor.adminId), target.roleGroup.permissions);
  return target;
}

/** The store always keeps an active Owner: the one role that can fix everything else. */
async function assertAnotherOwner(tx: Tx, target: Row): Promise<void> {
  if (!target.roleGroup?.isSystem || target.roleGroup.name !== OWNER_ROLE.name) return;
  // Locked, so two owners can't each remove "the other one" at once.
  await tx.$queryRaw`SELECT id FROM users WHERE role_group_id = ${target.roleGroup.id}::uuid FOR UPDATE`;
  const others = await tx.user.count({
    where: { roleGroupId: target.roleGroup.id, isActive: true, id: { not: target.id } },
  });
  if (!others) throw new HttpError(409, 'LAST_OWNER', 'The store needs at least one active owner');
}

/**
 * Finds the store account for an email. Someone who has a Supabase login but has
 * never opened the store has no account yet: it's made here, as db:make-owner does.
 */
async function accountByEmail(tx: Tx, email: string) {
  const existing = await tx.user.findUnique({ where: { email }, include });
  if (existing) return existing;
  let login: { id: string }[] = [];
  try {
    login = await tx.$queryRaw<{ id: string }[]>`
      SELECT id::text FROM auth.users
      WHERE lower(email) = ${email} AND email_confirmed_at IS NOT NULL AND deleted_at IS NULL`;
  } catch (err) {
    // No auth schema (outside Supabase): there's nobody to find.
    const code =
      (err as { meta?: { code?: string } }).meta?.code ?? (err as { code?: string }).code;
    if (code !== '42P01' && code !== 'P2010') throw err;
  }
  const [found] = login;
  if (!found) {
    throw new HttpError(
      404,
      'USER_NOT_FOUND',
      'No confirmed account has this email. They need to sign up first',
    );
  }
  return tx.user.create({
    data: { id: found.id, email, fullName: email.split('@')[0] ?? email },
    include,
  });
}

export async function grantRole(
  { email, roleId, pin }: z.infer<typeof grantRoleSchema>,
  actor: Actor,
): Promise<StaffMember> {
  await verifyPin(actor.adminId, pin);
  const row = await prisma.$transaction(async (tx) => {
    const role = await tx.roleGroup.findUnique({ where: { id: roleId } });
    if (!role) throw HttpError.notFound('Role not found');
    assertHolds(await permissionsOf(tx, actor.adminId), role.permissions);
    const account = await accountByEmail(tx, email);
    if (account.roleGroupId) {
      throw new HttpError(
        409,
        'ALREADY_STAFF',
        'This account already has a role. Change it instead',
      );
    }
    const updated = await tx.user.update({
      where: { id: account.id },
      data: { roleGroupId: role.id },
      include,
    });
    await recordAudit(tx, actor, {
      action: 'staff.grant',
      entity: 'user',
      entityId: account.id,
      after: { email, role: role.name },
    });
    return updated;
  });
  if (!hasRole(row)) throw new Error('unreachable');
  return toStaff(row);
}

export async function updateStaff(
  id: string,
  { roleId, isActive, pin }: z.infer<typeof updateStaffSchema>,
  actor: Actor,
): Promise<StaffMember> {
  await verifyPin(actor.adminId, pin);
  const row = await prisma.$transaction(async (tx) => {
    const target = await manageable(tx, id, actor);
    const newRole = roleId ? await tx.roleGroup.findUnique({ where: { id: roleId } }) : null;
    if (roleId && !newRole) throw HttpError.notFound('Role not found');
    if (newRole) assertHolds(await permissionsOf(tx, actor.adminId), newRole.permissions);
    const losesOwner = (newRole && newRole.id !== target.roleGroupId) || isActive === false;
    if (losesOwner) await assertAnotherOwner(tx, target);

    const updated = await tx.user.update({
      where: { id },
      data: {
        ...(newRole && { roleGroupId: newRole.id }),
        ...(isActive !== undefined && { isActive }),
      },
      include,
    });
    await recordAudit(tx, actor, {
      action: 'staff.update',
      entity: 'user',
      entityId: id,
      before: { role: target.roleGroup.name, isActive: target.isActive },
      after: {
        role: newRole?.name ?? target.roleGroup.name,
        isActive: isActive ?? target.isActive,
      },
    });
    return updated;
  });
  if (!hasRole(row)) throw new Error('unreachable');
  return toStaff(row);
}

/** Takes the role away: they're an ordinary customer again, and their PIN is cleared. */
export async function revokeStaff(id: string, pin: string, actor: Actor): Promise<void> {
  await verifyPin(actor.adminId, pin);
  await prisma.$transaction(async (tx) => {
    const target = await manageable(tx, id, actor);
    await assertAnotherOwner(tx, target);
    await tx.user.update({ where: { id }, data: { roleGroupId: null, pinHash: null } });
    await recordAudit(tx, actor, {
      action: 'staff.revoke',
      entity: 'user',
      entityId: id,
      before: { role: target.roleGroup.name, email: target.email },
    });
  });
}
