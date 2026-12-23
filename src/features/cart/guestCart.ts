import { useSyncExternalStore } from 'react';

/**
 * The cart of a visitor who is not signed in (FRONTEND_STRUCTURE.md §9.4): variant ids and
 * quantities in `localStorage`, nothing else — no prices, no names. What is shown for these
 * lines is fetched from the catalogue each time, and the lines move to the server cart when the
 * visitor signs in.
 */
export type GuestLine = { variantId: string; quantity: number; addedAt: string };

export const GUEST_CART_KEY = 'sf.guestCart.v1';
/** Same ceilings as the API (ecommerce-api `cart.schemas.ts`). */
export const MAX_GUEST_LINES = 50;
export const HARD_MAX_QTY = 99;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMPTY: readonly GuestLine[] = Object.freeze([]);

/** Storage content is not trusted: anything that is not a well-formed line is dropped. */
function parse(raw: string | null): readonly GuestLine[] {
  if (raw === null) return EMPTY;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return EMPTY;
  }
  if (!Array.isArray(value)) return EMPTY;
  const lines: GuestLine[] = [];
  const seen = new Set<string>();
  for (const item of value as unknown[]) {
    if (typeof item !== 'object' || item === null) continue;
    const { variantId, quantity, addedAt } = item as Record<string, unknown>;
    if (typeof variantId !== 'string' || !UUID.test(variantId) || seen.has(variantId)) continue;
    if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1) continue;
    seen.add(variantId);
    lines.push({
      variantId,
      quantity: Math.min(quantity, HARD_MAX_QTY),
      addedAt: typeof addedAt === 'string' ? addedAt : new Date(0).toISOString(),
    });
    if (lines.length === MAX_GUEST_LINES) break;
  }
  return lines.length === 0 ? EMPTY : lines;
}

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    // Storage can be blocked (private mode, policy): the cart then lives for this page only.
    return null;
  }
}

let cache: readonly GuestLine[] | null = null;
const listeners = new Set<() => void>();

function read(): readonly GuestLine[] {
  cache ??= parse(storage()?.getItem(GUEST_CART_KEY) ?? null);
  return cache;
}

function write(lines: readonly GuestLine[]): void {
  cache = lines.length === 0 ? EMPTY : lines;
  try {
    if (lines.length === 0) storage()?.removeItem(GUEST_CART_KEY);
    else storage()?.setItem(GUEST_CART_KEY, JSON.stringify(lines));
  } catch {
    // Quota or blocked storage: the in-memory copy still serves this page.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Another tab changed the cart.
  const onStorage = (event: StorageEvent): void => {
    if (event.key !== null && event.key !== GUEST_CART_KEY) return;
    cache = null;
    listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

const clamp = (quantity: number, max: number): number =>
  Math.max(1, Math.min(Math.trunc(quantity), max, HARD_MAX_QTY));

export const guestCart = {
  lines: read,

  /**
   * Adds to a line, never beyond `max` (what one order line may hold for this variant).
   * Returns how many pieces were actually added — 0 when the line was already full.
   */
  add(variantId: string, quantity: number, max: number): number {
    const lines = read();
    const existing = lines.find((line) => line.variantId === variantId);
    if (existing === undefined) {
      if (lines.length >= MAX_GUEST_LINES || max < 1) return 0;
      const added = clamp(quantity, max);
      write([...lines, { variantId, quantity: added, addedAt: new Date().toISOString() }]);
      return added;
    }
    const next = clamp(existing.quantity + quantity, Math.max(max, 1));
    if (next <= existing.quantity) return 0;
    write(lines.map((line) => (line === existing ? { ...line, quantity: next } : line)));
    return next - existing.quantity;
  },

  setQuantity(variantId: string, quantity: number, max: number): void {
    write(
      read().map((line) =>
        line.variantId === variantId ? { ...line, quantity: clamp(quantity, max) } : line,
      ),
    );
  },

  remove(variantId: string): void {
    write(read().filter((line) => line.variantId !== variantId));
  },

  clear(): void {
    write(EMPTY);
  },

  /** Tests only: forget the in-memory copy so the next read comes from storage. */
  resetCache(): void {
    cache = null;
  },
};

/** The guest lines, re-rendering on every change (also from another tab). */
export function useGuestLines(): readonly GuestLine[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}
