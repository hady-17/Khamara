import { describe, expect, it } from 'vitest';
import { ALL_PERMISSIONS, OWNER_ROLE, hasPermission, isPermission } from '../index';

describe('permissions', () => {
  it('builds resource:action pairs', () => {
    expect(ALL_PERMISSIONS).toContain('products:read');
    expect(ALL_PERMISSIONS).toContain('settings:write');
    expect(isPermission('products:delete')).toBe(false);
  });

  it('owner has every permission', () => {
    expect(OWNER_ROLE.permissions).toEqual(ALL_PERMISSIONS);
  });

  it('write implies read on the same resource only', () => {
    expect(hasPermission(['orders:write'], 'orders:read')).toBe(true);
    expect(hasPermission(['orders:read'], 'orders:write')).toBe(false);
    expect(hasPermission(['orders:write'], 'products:read')).toBe(false);
    expect(hasPermission([], 'dashboard:read')).toBe(false);
  });
});
