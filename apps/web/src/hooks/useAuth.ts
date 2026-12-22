'use client';

import { hasPermission, type Permission, type Profile } from '@abaya/shared';
import { useAuthStore } from '@/stores/authStore';
import { useHydrated } from './useHydrated';

/**
 * The signed-in customer: undefined until the saved session has been read,
 * then their profile, or null when signed out.
 */
export function useUser(): Profile | null | undefined {
  const user = useAuthStore((s) => s.session?.user ?? null);
  return useHydrated() ? user : undefined;
}

/** What the signed-in person may do: `can('orders:write')`. For showing and hiding only. */
export function useCan() {
  const granted = useUser()?.permissions ?? [];
  return (required: Permission) => hasPermission(granted, required);
}
