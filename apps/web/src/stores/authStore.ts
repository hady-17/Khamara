import type { AuthSession } from '@abaya/shared';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type AuthState = {
  /** Null when signed out. Change it through lib/account.ts, not directly. */
  session: AuthSession | null;
  setSession: (session: AuthSession | null) => void;
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      session: null,
      setSession: (session) => set({ session }),
    }),
    { name: 'khamara-session', version: 1 },
  ),
);
