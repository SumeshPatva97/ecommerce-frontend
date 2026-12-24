import { useSyncExternalStore } from 'react';

/**
 * The products a visitor who is not signed in has looked at (FRONTEND_STRUCTURE.md §9.1, OQ-33):
 * product ids with the time of the view in `localStorage`, newest first — no names, no prices.
 * What is shown for them is fetched from the catalogue each time, and the entries move to the
 * customer's account when the visitor signs in.
 */
export type GuestView = { productId: string; viewedAt: string };

export const RECENTLY_VIEWED_KEY = 'sf.recentlyViewed.v1';
/** Same ceiling as the API (ecommerce-api `me-addresses.schemas.ts`, RECENTLY_VIEWED_MAX). */
export const MAX_RECENTLY_VIEWED = 20;

// As strict as the API's own check (version and variant digits): one id the API refuses would
// make it refuse the whole `ids` list or the whole merge.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
/** True for an id the API accepts as a product id; anything else is never stored or sent. */
export const isProductId = (value: string): boolean => UUID.test(value);
const EMPTY: readonly GuestView[] = Object.freeze([]);
const LAST_FOUR_DIGIT_YEAR_MS = Date.UTC(9999, 11, 31, 23, 59, 59, 999);

/** Storage content is not trusted: anything that is not a well-formed view is dropped. */
function parse(raw: string | null): readonly GuestView[] {
  if (raw === null) return EMPTY;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return EMPTY;
  }
  if (!Array.isArray(value)) return EMPTY;
  const views: GuestView[] = [];
  const seen = new Set<string>();
  for (const item of value as unknown[]) {
    if (typeof item !== 'object' || item === null) continue;
    const { productId, viewedAt } = item as Record<string, unknown>;
    if (typeof productId !== 'string' || !isProductId(productId)) continue;
    if (seen.has(productId)) continue;
    seen.add(productId);
    // The merge endpoint insists on an ISO date-time with a four-digit year, so a time that is
    // unreadable or outside the years 1970 to 9999 becomes "long ago".
    const time = typeof viewedAt === 'string' ? Date.parse(viewedAt) : Number.NaN;
    const usable = time >= 0 && time <= LAST_FOUR_DIGIT_YEAR_MS;
    views.push({ productId, viewedAt: new Date(usable ? time : 0).toISOString() });
    if (views.length === MAX_RECENTLY_VIEWED) break;
  }
  return views.length === 0 ? EMPTY : views;
}

// The list is re-parsed only when the stored text changes, so readers get a stable reference.
let cachedRaw: string | null = null;
let cache: readonly GuestView[] = EMPTY;
/** Storage refused us (private mode, policy, quota): the list then lives for this page only. */
let memoryOnly = false;
const listeners = new Set<() => void>();

function read(): readonly GuestView[] {
  if (memoryOnly) return cache;
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(RECENTLY_VIEWED_KEY);
  } catch {
    memoryOnly = true;
    return cache;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cache = parse(raw);
  }
  return cache;
}

function write(views: readonly GuestView[]): void {
  const raw = views.length === 0 ? null : JSON.stringify(views);
  cache = views.length === 0 ? EMPTY : views;
  cachedRaw = raw;
  try {
    if (raw === null) window.localStorage.removeItem(RECENTLY_VIEWED_KEY);
    else window.localStorage.setItem(RECENTLY_VIEWED_KEY, raw);
  } catch {
    memoryOnly = true;
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Another tab recorded a view; `read` notices the changed text by itself.
  const onStorage = (event: StorageEvent): void => {
    if (event.key === null || event.key === RECENTLY_VIEWED_KEY) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export const guestViews = {
  list: read,

  /** Puts the product first; an earlier view of it is replaced, the oldest entry falls off. */
  record(productId: string, at: Date = new Date()): void {
    if (!isProductId(productId)) return;
    // The id is kept exactly as the API sent it: the answers are matched to it by that text.
    const rest = read().filter((view) => view.productId !== productId);
    write([{ productId, viewedAt: at.toISOString() }, ...rest].slice(0, MAX_RECENTLY_VIEWED));
  },

  /**
   * Drops exactly the views the account has taken over. A view recorded while the merge was on
   * its way has a newer time and stays, to be merged the next time.
   */
  forget(merged: readonly GuestView[]): void {
    const taken = new Set(merged.map((view) => `${view.productId}|${view.viewedAt}`));
    const current = read();
    const left = current.filter((view) => !taken.has(`${view.productId}|${view.viewedAt}`));
    if (left.length !== current.length) write(left);
  },

  clear(): void {
    write(EMPTY);
  },

  /** Tests only: forget the in-memory copy so the next read comes from storage. */
  resetCache(): void {
    cachedRaw = null;
    cache = EMPTY;
    memoryOnly = false;
  },
};

/** The guest's views, re-rendering on every change (also from another tab). */
export function useGuestViews(): readonly GuestView[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}
