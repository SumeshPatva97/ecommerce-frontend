import type { QueryClient } from '@tanstack/react-query';

import {
  onSessionEvent,
  refreshSession,
  tokenStore,
  type SessionPayload,
  type SessionUser,
} from '@/lib/apiClient';
import { useSessionStore } from '@/stores/sessionStore';

import { logout } from './api/authApi';

/**
 * The session as the application sees it (FRONTEND_STRUCTURE.md §11.2, §11.3): start-up refresh,
 * sign-in, sign-out, the proactive refresh before the access token expires, and keeping the
 * other tabs of the same browser in step.
 */

/** First element of every query key that holds one customer's own data. */
const PRIVATE_ROOTS = new Set(['me', 'cart', 'wishlist', 'orders', 'checkout']);
const isPrivate = (key: readonly unknown[]): boolean =>
  typeof key[0] === 'string' && PRIVATE_ROOTS.has(key[0]);

type TabMessage = { type: 'login' } | { type: 'logout' };

let queryClient: QueryClient | null = null;
let channel: BroadcastChannel | null = null;
let refreshTimer: ReturnType<typeof setTimeout> | undefined;
let wakeListener: (() => void) | undefined;
const signedInHooks = new Set<() => void>();

/** Work to do right after a sign-in in this tab (the cart merges its guest lines here). */
export function onSignedIn(hook: () => void): () => void {
  signedInHooks.add(hook);
  return () => {
    signedInHooks.delete(hook);
  };
}

function summary(user: SessionUser) {
  return { id: user.id, firstName: user.firstName, emailVerified: user.emailVerified };
}

function cancelProactiveRefresh(): void {
  clearTimeout(refreshTimer);
  if (wakeListener !== undefined) document.removeEventListener('visibilitychange', wakeListener);
  wakeListener = undefined;
}

/** Rule 5 of §11.3: refresh about a minute before expiry, and only while the tab is visible. */
function scheduleProactiveRefresh(expiresInSeconds: number): void {
  cancelProactiveRefresh();
  const run = (): void => {
    if (tokenStore.get() !== null) void refreshSession().catch(() => undefined);
  };
  refreshTimer = setTimeout(
    () => {
      if (document.visibilityState === 'visible') {
        run();
        return;
      }
      wakeListener = () => {
        if (document.visibilityState !== 'visible') return;
        cancelProactiveRefresh();
        run();
      };
      document.addEventListener('visibilitychange', wakeListener);
    },
    Math.max(5, expiresInSeconds - 60) * 1000,
  );
}

function startLocalSession(payload: SessionPayload): void {
  useSessionStore.getState().setAuthenticated(summary(payload.user));
  scheduleProactiveRefresh(payload.expiresIn);
}

function endLocalSession(): void {
  cancelProactiveRefresh();
  tokenStore.clear();
  useSessionStore.getState().setAnonymous();
  // Nothing of the previous customer may stay on screen or in the cache.
  queryClient?.removeQueries({ predicate: (query) => isPrivate(query.queryKey) });
}

/** Wires the session to the query cache and to the other tabs. Returns the undo. */
export function initSession(client: QueryClient): () => void {
  queryClient = client;
  const stopListening = onSessionEvent((event) => {
    if (event.type === 'refreshed') startLocalSession(event.payload);
    else endLocalSession();
  });
  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel('sf-auth');
    channel.onmessage = (message: MessageEvent<TabMessage>) => {
      if (message.data.type === 'logout') endLocalSession();
      // Another tab signed in: this one picks the session up through the shared cookie.
      else if (useSessionStore.getState().status !== 'authenticated') void bootstrapSession();
    };
  }
  return () => {
    stopListening();
    cancelProactiveRefresh();
    channel?.close();
    channel = null;
    queryClient = null;
  };
}

/**
 * On page load the access token is gone by design; the refresh cookie, if there is one, brings a
 * new one. Any failure leaves the visitor anonymous: public pages work either way.
 */
export async function bootstrapSession(): Promise<void> {
  try {
    await refreshSession();
  } catch {
    if (useSessionStore.getState().status !== 'authenticated') {
      useSessionStore.getState().setAnonymous();
    }
  }
}

/** After `POST /auth/login` answered. */
export function signIn(payload: SessionPayload): void {
  tokenStore.set(payload.accessToken);
  startLocalSession(payload);
  void queryClient?.invalidateQueries({ predicate: (query) => isPrivate(query.queryKey) });
  channel?.postMessage({ type: 'login' } satisfies TabMessage);
  for (const hook of signedInHooks) hook();
}

/** Ends the session here and in the other tabs. The API call may fail; the local end may not. */
export async function signOut(): Promise<void> {
  try {
    await logout();
  } catch {
    // The cookie may outlive this; the server-side session still expires on its own.
  }
  endLocalSession();
  channel?.postMessage({ type: 'logout' } satisfies TabMessage);
}

/** After the email was verified in this tab: the store and the token's claims catch up. */
export function markEmailVerified(): void {
  if (useSessionStore.getState().status !== 'authenticated') return;
  useSessionStore.getState().setEmailVerified();
  void refreshSession().catch(() => undefined);
}
