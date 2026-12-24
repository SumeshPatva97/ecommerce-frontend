import {
  keepPreviousData,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import type { ProductCardDto } from '@/features/products';
import { STALE } from '@/lib/apiClient';
import { useSessionStore } from '@/stores/sessionStore';

import { guestViews, isProductId, useGuestViews } from '../guestViews';
import { getProductsByIds, getRecentlyViewed, mergeViews, recordView } from './recentlyViewedApi';

/** Starts with `me`: the session drops the customer's own data from the cache on sign-out. */
export const recentlyViewedKey = ['me', 'recently-viewed'] as const;
// Sorted, so viewing a known product again (a new order, the same set) does not fetch again.
const guestKey = (ids: readonly string[]) => ['recently-viewed', 'guest', [...ids].sort()] as const;

const isSignedIn = (): boolean => useSessionStore.getState().status === 'authenticated';

export type RecentlyViewedView = {
  /** `guest`: ids kept in this browser. `server`: the customer's list from the API. */
  mode: 'guest' | 'server';
  isPending: boolean;
  /** Newest first, at most 20; a product the catalogue no longer shows is simply missing. */
  products: ProductCardDto[];
};

/**
 * The recently viewed products, whichever kind the visitor has: the account's list when signed
 * in, otherwise the ids kept in this browser with what the catalogue says about them now.
 */
export function useRecentlyViewed(): RecentlyViewedView {
  const signedIn = useSessionStore((state) => state.status === 'authenticated');
  const views = useGuestViews();
  const ids = views.map((view) => view.productId);

  const server = useQuery({
    queryKey: recentlyViewedKey,
    queryFn: ({ signal }) => getRecentlyViewed(signal),
    enabled: signedIn,
    // The cards carry prices.
    staleTime: STALE.priced,
  });
  const guest = useQuery({
    queryKey: guestKey(ids),
    queryFn: ({ signal }) => getProductsByIds(ids, signal),
    enabled: !signedIn && ids.length > 0,
    staleTime: STALE.priced,
    placeholderData: keepPreviousData,
  });

  if (signedIn) {
    return { mode: 'server', isPending: server.isPending, products: server.data ?? [] };
  }
  // The browser's order decides, whatever order the cached answer was fetched in.
  const byId = new Map((guest.data ?? []).map((product) => [product.id, product]));
  const products = ids.flatMap((id) => byId.get(id) ?? []);
  return { mode: 'guest', isPending: ids.length > 0 && guest.isPending, products };
}

/** USER_WORKFLOWS.md §6: the same product within 60 s is not posted again. */
const REPOST_AFTER_MS = 60_000;
// The last view sent to the API. Only the newest one is remembered: once another product has
// been viewed, a view of this one must be sent again to move it back to the front.
let lastSent: { customerId: string; productId: string; at: number } | null = null;

/** Tests only: forget which view was sent last. */
export function resetViewTracking(): void {
  lastSent = null;
}

/**
 * Records that the product page of `productId` was opened: once per visit of that page, however
 * often it renders — in the account when signed in, otherwise in this browser. It waits until
 * the session is known, so a signed-in customer's view is not written to the browser first.
 * A view that cannot be recorded is not worth an error message: failures are silent.
 */
export function useTrackProductView(productId: string | undefined): void {
  const queryClient = useQueryClient();
  const sessionKnown = useSessionStore((state) => state.status !== 'unknown');
  // Survives the second run of the effect under StrictMode, so one visit records one view.
  const recorded = useRef<string | null>(null);

  useEffect(() => {
    if (productId === undefined || !sessionKnown || recorded.current === productId) return;
    recorded.current = productId;
    // An id the API would refuse is neither stored nor sent.
    if (!isProductId(productId)) return;
    const { status, user } = useSessionStore.getState();
    if (status !== 'authenticated' || user === null) {
      guestViews.record(productId);
      return;
    }
    const now = Date.now();
    if (
      lastSent !== null &&
      lastSent.customerId === user.id &&
      lastSent.productId === productId &&
      now - lastSent.at < REPOST_AFTER_MS
    ) {
      return;
    }
    const sent = { customerId: user.id, productId, at: now };
    lastSent = sent;
    void recordView(productId).then(
      // A rail that is on screen fetches the new order; otherwise the list is only marked stale.
      () => queryClient.invalidateQueries({ queryKey: recentlyViewedKey }),
      () => {
        // Not recorded: the next visit may try again at once.
        if (lastSent === sent) lastSent = null;
      },
    );
  }, [productId, sessionKnown, queryClient]);
}

/**
 * Moves the guest views into the customer's account whenever a session exists and guest views
 * are left — right after signing in, and also on a page load where the visitor was already
 * signed in. The local entries are removed only after the API has taken them. Returns the undo.
 */
export function initRecentlyViewedSync(queryClient: QueryClient): () => void {
  let merging = false;
  const merge = async (): Promise<void> => {
    const views = guestViews.list();
    if (merging || views.length === 0 || !isSignedIn()) return;
    const customerId = useSessionStore.getState().user?.id;
    merging = true;
    try {
      const merged = await mergeViews(views);
      guestViews.forget(views);
      // The answer belongs to the customer who was signed in when the merge was sent.
      if (isSignedIn() && useSessionStore.getState().user?.id === customerId) {
        // A `GET /me/recently-viewed` that started before the merge must not overwrite it.
        await queryClient.cancelQueries({ queryKey: recentlyViewedKey });
        queryClient.setQueryData(recentlyViewedKey, merged);
      }
    } catch {
      // The views stay in the browser and are offered again on the next sign-in or page load.
    } finally {
      merging = false;
    }
  };
  void merge();
  return useSessionStore.subscribe((state, previous) => {
    if (state.status === 'authenticated' && previous.status !== 'authenticated') void merge();
  });
}
