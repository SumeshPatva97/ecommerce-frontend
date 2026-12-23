import { create } from 'zustand';

/**
 * Who is using the storefront (FRONTEND_STRUCTURE.md §9.3). `unknown` lasts from page load until
 * the silent refresh has answered. Held in memory only; the access token is not in here.
 */
export type SessionUserSummary = { id: string; firstName: string; emailVerified: boolean };

type SessionState = {
  status: 'unknown' | 'anonymous' | 'authenticated';
  user: SessionUserSummary | null;
  setAuthenticated: (user: SessionUserSummary) => void;
  setAnonymous: () => void;
  setEmailVerified: () => void;
};

export const useSessionStore = create<SessionState>((set) => ({
  status: 'unknown',
  user: null,
  setAuthenticated: (user) => set({ status: 'authenticated', user }),
  setAnonymous: () => set({ status: 'anonymous', user: null }),
  setEmailVerified: () =>
    set((state) =>
      state.user === null ? state : { user: { ...state.user, emailVerified: true } },
    ),
}));
