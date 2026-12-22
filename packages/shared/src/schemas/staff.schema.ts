import { z } from 'zod';
import { isPermission } from '../constants/roles';
import { emailSchema, idSchema, pinSchema, textSchema, timestampSchema } from './common.schema';

const permissionSchema = z.string().refine(isPermission, 'Unknown permission');
const permissionsSchema = z.array(permissionSchema).min(1).max(100);

export const roleSchema = z.object({
  id: idSchema,
  name: z.string(),
  /** e.g. "products:write". `write` includes `read`. */
  permissions: z.array(z.string()),
  /** Built in (Owner): can't be changed or deleted. */
  isSystem: z.boolean(),
  /** Accounts that have this role. */
  userCount: z.int().min(0),
});

/** Every change to roles and admin accounts needs the signed-in admin's PIN. */
export const pinOnlySchema = z.object({ pin: pinSchema });

/** POST /api/admin/roles */
export const createRoleSchema = z.object({
  name: textSchema(60),
  permissions: permissionsSchema,
  pin: pinSchema,
});

/** PATCH /api/admin/roles/:id */
export const updateRoleSchema = z
  .object({
    name: textSchema(60).optional(),
    permissions: permissionsSchema.optional(),
    pin: pinSchema,
  })
  .refine((r) => r.name !== undefined || r.permissions !== undefined, {
    message: 'Nothing to change',
    path: ['name'],
  });

/** An admin account: someone with a role. */
export const staffMemberSchema = z.object({
  id: idSchema,
  fullName: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  role: z.object({ id: idSchema, name: z.string() }),
  isActive: z.boolean(),
  /** Whether they have set their PIN yet. */
  hasPin: z.boolean(),
  createdAt: timestampSchema,
});

/** POST /api/admin/users: gives an existing account (they have signed up) a role. */
export const grantRoleSchema = z.object({
  email: emailSchema,
  roleId: idSchema,
  pin: pinSchema,
});

/** PATCH /api/admin/users/:id */
export const updateStaffSchema = z
  .object({
    roleId: idSchema.optional(),
    isActive: z.boolean().optional(),
    pin: pinSchema,
  })
  .refine((r) => r.roleId !== undefined || r.isActive !== undefined, {
    message: 'Nothing to change',
    path: ['roleId'],
  });
