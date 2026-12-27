import {
  createRoleSchema,
  grantRoleSchema,
  hasPermission,
  OWNER_ROLE,
  ALL_PERMISSIONS,
  updateRoleSchema,
  updateStaffSchema,
  type CreateRoleInput,
  type GrantRoleInput,
  type Role,
  type StaffMember,
  type UpdateRoleInput,
  type UpdateStaffInput,
} from '@abaya/shared';
import { ApiRequestError } from '../lib/api';
import { newId } from '../lib/utils';
import { verifyMockPin } from './admin';
import { accountByEmail, accountById, ownerSummary, setAccountPermissions } from './account';
import { daysAgo, load, save } from './storage';

// Roles and admin accounts, pretended in this browser. It refuses what the real API does:
// nobody hands out more than they hold, the Owner role is fixed, and the store keeps an owner.
// Giving someone a role changes what their mock account can open at its next sign-in.

/** Who is asking: the signed-in admin. The mock has no tokens to read it from. */
export type Actor = { id: string; permissions: readonly string[] };

type StoredRole = Omit<Role, 'userCount'>;
type StoredStaff = {
  userId: string;
  roleId: string;
  isActive: boolean;
  hasPin: boolean;
  createdAt: string;
};

const ROLES_KEY = 'khamara-mock-roles';
const STAFF_KEY = 'khamara-mock-staff';
const OWNER_ROLE_ID = 'b0000000-0000-4000-8000-000000000001';

const readRoles = () =>
  load<StoredRole[]>(ROLES_KEY, () => [
    {
      id: OWNER_ROLE_ID,
      name: OWNER_ROLE.name,
      permissions: [...ALL_PERMISSIONS],
      isSystem: true,
    },
    {
      id: 'b0000000-0000-4000-8000-000000000002',
      name: 'Order manager',
      permissions: [
        'customers:read',
        'dashboard:read',
        'inventory:read',
        'orders:write',
        'returns:write',
      ],
      isSystem: false,
    },
    {
      id: 'b0000000-0000-4000-8000-000000000003',
      name: 'Catalogue editor',
      permissions: ['categories:write', 'inventory:write', 'products:write'],
      isSystem: false,
    },
  ]);

const readStaff = () =>
  load<StoredStaff[]>(STAFF_KEY, () => [
    {
      userId: ownerSummary().id,
      roleId: OWNER_ROLE_ID,
      isActive: true,
      hasPin: true,
      createdAt: daysAgo(120),
    },
  ]);

const refused = (status: number, code: string, message: string) =>
  new ApiRequestError(status, code, message);
const notFound = () => refused(404, 'NOT_FOUND', 'Not found');

const tidy = (permissions: string[]) => [...new Set(permissions)].sort();

/** Admins can only give, or manage, what they hold themselves. */
function assertHolds(actor: Actor, wanted: readonly string[]) {
  const missing = wanted.filter((p) => !hasPermission(actor.permissions, p as never));
  if (missing.length) {
    throw refused(403, 'CANNOT_GRANT', 'You can only give or manage permissions you have');
  }
}

// ---------- Roles ----------

export function listRoles(): Role[] {
  const staff = readStaff();
  return readRoles()
    .map((role) => ({ ...role, userCount: staff.filter((s) => s.roleId === role.id).length }))
    .sort((a, b) => Number(b.isSystem) - Number(a.isSystem) || a.name.localeCompare(b.name));
}

const nameTaken = (roles: StoredRole[], name: string, exceptId?: string) =>
  roles.some((r) => r.id !== exceptId && r.name.toLowerCase() === name.toLowerCase());

export function createRole(input: CreateRoleInput, actor: Actor): void {
  const { name, permissions, pin } = createRoleSchema.parse(input);
  verifyMockPin(pin);
  assertHolds(actor, permissions);
  const roles = readRoles();
  if (nameTaken(roles, name)) throw refused(409, 'NAME_TAKEN', 'Another role has this name');
  roles.push({ id: newId(), name, permissions: tidy(permissions), isSystem: false });
  save(ROLES_KEY, roles);
}

export function updateRole(id: string, input: UpdateRoleInput, actor: Actor): void {
  const { name, permissions, pin } = updateRoleSchema.parse(input);
  verifyMockPin(pin);
  const roles = readRoles();
  const role = roles.find((r) => r.id === id);
  if (!role) throw notFound();
  if (role.isSystem) throw refused(409, 'ROLE_LOCKED', 'This built-in role is fixed');
  if (permissions) assertHolds(actor, permissions);
  if (name && nameTaken(roles, name, id)) {
    throw refused(409, 'NAME_TAKEN', 'Another role has this name');
  }
  if (name) role.name = name;
  if (permissions) role.permissions = tidy(permissions);
  save(ROLES_KEY, roles);
  // Whoever has the role gets the new permissions at their next sign-in.
  if (permissions) {
    for (const s of readStaff().filter((s) => s.roleId === id)) {
      setAccountPermissions(s.userId, role.permissions);
    }
  }
}

export function deleteRole(id: string, pin: string): void {
  verifyMockPin(pin);
  const roles = readRoles();
  const role = roles.find((r) => r.id === id);
  if (!role) throw notFound();
  if (role.isSystem) throw refused(409, 'ROLE_LOCKED', 'This built-in role is fixed');
  if (readStaff().some((s) => s.roleId === id)) {
    throw refused(409, 'ROLE_IN_USE', 'Accounts still have this role. Move them first');
  }
  save(
    ROLES_KEY,
    roles.filter((r) => r.id !== id),
  );
}

// ---------- Admin accounts ----------

function toMember(stored: StoredStaff, roles: StoredRole[]): StaffMember {
  const account = accountById(stored.userId);
  const role = roles.find((r) => r.id === stored.roleId);
  if (!account || !role) throw notFound();
  return {
    id: stored.userId,
    fullName: account.fullName,
    email: account.email,
    phone: account.phone,
    role: { id: role.id, name: role.name },
    isActive: stored.isActive,
    hasPin: stored.hasPin,
    createdAt: stored.createdAt,
  };
}

export function listStaff(): StaffMember[] {
  const roles = readRoles();
  return readStaff().map((s) => toMember(s, roles));
}

/** The store always keeps an active Owner. */
function assertAnotherOwner(staff: StoredStaff[], target: StoredStaff) {
  if (target.roleId !== OWNER_ROLE_ID) return;
  if (!staff.some((s) => s.roleId === OWNER_ROLE_ID && s.isActive && s.userId !== target.userId)) {
    throw refused(409, 'LAST_OWNER', 'The store needs at least one active owner');
  }
}

/** An admin account that this admin may manage. */
function manageable(staff: StoredStaff[], roles: StoredRole[], id: string, actor: Actor) {
  if (id === actor.id) {
    throw refused(409, 'SELF_CHANGE', 'Ask another admin to change your own account');
  }
  const target = staff.find((s) => s.userId === id);
  if (!target) throw notFound();
  assertHolds(actor, roles.find((r) => r.id === target.roleId)?.permissions ?? []);
  return target;
}

export function grantRole(input: GrantRoleInput, actor: Actor): void {
  const { email, roleId, pin } = grantRoleSchema.parse(input);
  verifyMockPin(pin);
  const roles = readRoles();
  const role = roles.find((r) => r.id === roleId);
  if (!role) throw notFound();
  assertHolds(actor, role.permissions);
  const account = accountByEmail(email);
  if (!account) {
    throw refused(
      404,
      'USER_NOT_FOUND',
      'No confirmed account has this email. They need to sign up first',
    );
  }
  const staff = readStaff();
  if (staff.some((s) => s.userId === account.id)) {
    throw refused(409, 'ALREADY_STAFF', 'This account already has a role. Change it instead');
  }
  staff.push({
    userId: account.id,
    roleId,
    isActive: true,
    hasPin: false,
    createdAt: new Date().toISOString(),
  });
  save(STAFF_KEY, staff);
  setAccountPermissions(account.id, role.permissions);
}

export function updateStaff(id: string, input: UpdateStaffInput, actor: Actor): void {
  const { roleId, isActive, pin } = updateStaffSchema.parse(input);
  verifyMockPin(pin);
  const roles = readRoles();
  const staff = readStaff();
  const target = manageable(staff, roles, id, actor);
  const role = roleId ? roles.find((r) => r.id === roleId) : undefined;
  if (roleId && !role) throw notFound();
  if (role) assertHolds(actor, role.permissions);
  if ((role && role.id !== target.roleId) || isActive === false) assertAnotherOwner(staff, target);
  if (role) target.roleId = role.id;
  if (isActive !== undefined) target.isActive = isActive;
  save(STAFF_KEY, staff);
  const now = roles.find((r) => r.id === target.roleId);
  setAccountPermissions(id, target.isActive && now ? now.permissions : []);
}

/** Takes the role away: an ordinary customer again, and the PIN is cleared. */
export function revokeStaff(id: string, pin: string, actor: Actor): void {
  verifyMockPin(pin);
  const roles = readRoles();
  const staff = readStaff();
  const target = manageable(staff, roles, id, actor);
  assertAnotherOwner(staff, target);
  save(
    STAFF_KEY,
    staff.filter((s) => s.userId !== id),
  );
  setAccountPermissions(id, []);
}
