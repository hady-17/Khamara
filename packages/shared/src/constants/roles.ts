/** Admin areas that permissions are granted on (mirrors /api/admin/* routes). */
export const PERMISSION_RESOURCES = [
  'dashboard',
  'products',
  'categories',
  'bundles',
  'orders',
  'inventory',
  'customers',
  'shipping',
  'loyalty',
  'returns',
  'audit',
  'roles',
  'users',
  'settings',
] as const;
export type PermissionResource = (typeof PERMISSION_RESOURCES)[number];

export const PERMISSION_ACTIONS = ['read', 'write'] as const;
export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];

/** e.g. "products:read", "orders:write" — stored in RoleGroup.permissions. */
export type Permission = `${PermissionResource}:${PermissionAction}`;

export const ALL_PERMISSIONS: readonly Permission[] = PERMISSION_RESOURCES.flatMap((resource) =>
  PERMISSION_ACTIONS.map((action) => `${resource}:${action}` as const),
);

export const isPermission = (value: string): value is Permission =>
  (ALL_PERMISSIONS as readonly string[]).includes(value);

/** The built-in role created at setup. Has every permission and can create other roles. */
export const OWNER_ROLE = {
  name: 'Owner',
  permissions: ALL_PERMISSIONS,
} as const;

/** True if `granted` includes `required`. `write` implies `read` on the same resource. */
export const hasPermission = (granted: readonly string[], required: Permission): boolean => {
  if (granted.includes(required)) return true;
  const [resource, action] = required.split(':');
  return action === 'read' && granted.includes(`${resource}:write`);
};
