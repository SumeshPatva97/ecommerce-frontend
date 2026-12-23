/**
 * Access token, in memory only (FRONTEND_STRUCTURE.md §9.1, §11.2): never Web Storage, never a
 * cookie the script can read. A page reload loses it by design; the silent refresh of milestone
 * SF-2 restores it. Until then nothing sets a token and every request is anonymous.
 */
let accessToken: string | null = null;

export const tokenStore = {
  get: (): string | null => accessToken,
  set: (token: string): void => {
    accessToken = token;
  },
  clear: (): void => {
    accessToken = null;
  },
};
