import { useSyncExternalStore } from 'react';

/**
 * The compare list (FRONTEND_STRUCTURE.md §9.1, decision D-21): up to four products, kept in
 * `localStorage` only — the API knows nothing about it. An entry names the product (its slug)
 * and the top-level category it was added under, because a comparison stays within one category
 * (CUSTOMER_WEBSITE_LAYOUT §13). No price or stock is stored: the page asks the catalogue. The
 * list is kept in the order of adding, so its first entry is the oldest.
 */
export type CompareCategory = { slug: string; name: string };
export type CompareEntry = { slug: string; category: CompareCategory | null };

export const COMPARE_KEY = 'sf.compare.v1';
export const MAX_COMPARE = 4;

/** Why a product was not added, or that it was. */
export type CompareAddResult = 'added' | 'present' | 'full' | 'other-category' | 'invalid';

/** Same pattern as the API's slugs (ecommerce-api `lib/slug.ts`). */
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SLUG_MAX = 160;
const NAME_MAX = 150;
const EMPTY: readonly CompareEntry[] = Object.freeze([]);

const isSlug = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= SLUG_MAX && SLUG.test(value);

function parseCategory(value: unknown): CompareCategory | null {
  if (typeof value !== 'object' || value === null) return null;
  const { slug, name } = value as Record<string, unknown>;
  if (!isSlug(slug) || typeof name !== 'string') return null;
  const trimmed = name.trim().slice(0, NAME_MAX);
  return trimmed === '' ? null : { slug, name: trimmed };
}

/** Storage content is not trusted: anything that is not a well-formed entry is dropped. */
function parse(raw: string | null): readonly CompareEntry[] {
  if (raw === null) return EMPTY;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return EMPTY;
  }
  if (!Array.isArray(value)) return EMPTY;
  const entries: CompareEntry[] = [];
  const seen = new Set<string>();
  for (const item of value as unknown[]) {
    if (typeof item !== 'object' || item === null) continue;
    const { slug, category } = item as Record<string, unknown>;
    if (!isSlug(slug) || seen.has(slug)) continue;
    seen.add(slug);
    entries.push({ slug, category: parseCategory(category) });
    if (entries.length === MAX_COMPARE) break;
  }
  return entries.length === 0 ? EMPTY : entries;
}

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    // Storage can be blocked (private mode, policy): the list then lives for this page only.
    return null;
  }
}

let cache: readonly CompareEntry[] = EMPTY;
/** The stored text `cache` was read from; `undefined` = nothing read yet. */
let cachedRaw: string | null | undefined;
const listeners = new Set<() => void>();

/**
 * The current list. Storage is looked at on every call and parsed again only when its text has
 * changed, so the same array comes back until something really changes (React needs that).
 */
function read(): readonly CompareEntry[] {
  let raw: string | null;
  try {
    const store = storage();
    if (store === null) return cache;
    raw = store.getItem(COMPARE_KEY);
  } catch {
    return cache;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cache = parse(raw);
  }
  return cache;
}

function write(entries: readonly CompareEntry[]): void {
  cache = entries.length === 0 ? EMPTY : entries;
  try {
    const store = storage();
    if (store !== null) {
      if (entries.length === 0) {
        store.removeItem(COMPARE_KEY);
        cachedRaw = null;
      } else {
        const raw = JSON.stringify(entries);
        store.setItem(COMPARE_KEY, raw);
        cachedRaw = raw;
      }
    }
  } catch {
    // Quota or blocked storage: the in-memory copy still serves this page.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Another tab changed the list.
  const onStorage = (event: StorageEvent): void => {
    if (event.key !== null && event.key !== COMPARE_KEY) return;
    listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

function entryOf(slug: string, category: CompareCategory | null): CompareEntry | null {
  if (!isSlug(slug)) return null;
  return { slug, category: parseCategory(category) };
}

export const compareStore = {
  entries: read,

  has(slug: string): boolean {
    return read().some((entry) => entry.slug === slug);
  },

  /** The category this comparison is about, once a product with a known category is in it. */
  category(): CompareCategory | null {
    return read().find((entry) => entry.category !== null)?.category ?? null;
  },

  /**
   * Adds a product unless the list is full or holds another top-level category. Nothing is
   * replaced silently: the caller tells the visitor what stood in the way.
   */
  add(slug: string, category: CompareCategory | null): CompareAddResult {
    const entries = read();
    if (entries.some((entry) => entry.slug === slug)) return 'present';
    const entry = entryOf(slug, category);
    if (entry === null) return 'invalid';
    const current = compareStore.category();
    if (current !== null && entry.category !== null && current.slug !== entry.category.slug) {
      return 'other-category';
    }
    if (entries.length >= MAX_COMPARE) return 'full';
    write([...entries, entry]);
    return 'added';
  },

  /**
   * For a full list: the oldest product makes room for this one. The visitor asked for it by
   * name ("Replace the oldest"); a list that is not full simply gets the product added.
   */
  replaceOldest(slug: string, category: CompareCategory | null): CompareAddResult {
    const entries = read();
    if (entries.length < MAX_COMPARE) return compareStore.add(slug, category);
    if (entries.some((entry) => entry.slug === slug)) return 'present';
    const entry = entryOf(slug, category);
    if (entry === null) return 'invalid';
    const current = compareStore.category();
    if (current !== null && entry.category !== null && current.slug !== entry.category.slug) {
      return 'other-category';
    }
    write([...entries.slice(1), entry]);
    return 'added';
  },

  /** Empties the list and starts a new comparison with this product. */
  startWith(slug: string, category: CompareCategory | null): void {
    const entry = entryOf(slug, category);
    write(entry === null ? EMPTY : [entry]);
  },

  remove(slug: string): void {
    const entries = read();
    if (entries.some((entry) => entry.slug === slug)) {
      write(entries.filter((entry) => entry.slug !== slug));
    }
  },

  clear(): void {
    write(EMPTY);
  },

  /** Tests only: forget the in-memory copy so the next read comes from storage. */
  resetCache(): void {
    cache = EMPTY;
    cachedRaw = undefined;
  },
};

/** The compare list, re-rendering on every change (also from another tab). */
export function useCompareEntries(): readonly CompareEntry[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}
