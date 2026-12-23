import { useSyncExternalStore } from 'react';

import type { PaymentMethod } from './types';

/**
 * The checkout in progress (FRONTEND_STRUCTURE.md §7.1): what was chosen on each step, kept in
 * `sessionStorage` so a reload keeps it and another tab does not share it. It holds ids and one
 * random key only — no address, no amount.
 */
export type CheckoutDraft = {
  addressId?: string;
  shippingMethodId?: string;
  paymentMethod?: PaymentMethod;
  /** Made once per "Place order" attempt and kept until the API has answered (§7.1). */
  idempotencyKey?: string;
};

export const CHECKOUT_DRAFT_KEY = 'sf.checkoutDraft.v1';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMPTY: CheckoutDraft = Object.freeze({});

const uuid = (value: unknown): string | undefined =>
  typeof value === 'string' && UUID.test(value) ? value : undefined;

/** Storage content is not trusted: anything that is not what a draft may hold is dropped. */
function parse(raw: string | null): CheckoutDraft {
  if (raw === null) return EMPTY;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return EMPTY;
  }
  if (typeof value !== 'object' || value === null) return EMPTY;
  const source = value as Record<string, unknown>;
  const draft: CheckoutDraft = {};
  const addressId = uuid(source.addressId);
  const shippingMethodId = uuid(source.shippingMethodId);
  const idempotencyKey = uuid(source.idempotencyKey);
  if (addressId !== undefined) draft.addressId = addressId;
  if (shippingMethodId !== undefined) draft.shippingMethodId = shippingMethodId;
  if (source.paymentMethod === 'ONLINE' || source.paymentMethod === 'COD') {
    draft.paymentMethod = source.paymentMethod;
  }
  if (idempotencyKey !== undefined) draft.idempotencyKey = idempotencyKey;
  return draft;
}

function storage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

let cache: CheckoutDraft | null = null;
const listeners = new Set<() => void>();

function read(): CheckoutDraft {
  cache ??= parse(storage()?.getItem(CHECKOUT_DRAFT_KEY) ?? null);
  return cache;
}

function write(draft: CheckoutDraft): void {
  cache = Object.keys(draft).length === 0 ? EMPTY : draft;
  try {
    if (cache === EMPTY) storage()?.removeItem(CHECKOUT_DRAFT_KEY);
    else storage()?.setItem(CHECKOUT_DRAFT_KEY, JSON.stringify(cache));
  } catch {
    // Blocked storage: the draft then lives for this page only.
  }
  for (const listener of listeners) listener();
}

export const checkoutDraft = {
  get: read,

  /**
   * Records a choice. Changing an earlier step forgets the later ones (another address can mean
   * other delivery methods and payment options) and always forgets the place-order key.
   */
  choose(change: Pick<CheckoutDraft, 'addressId' | 'shippingMethodId' | 'paymentMethod'>): void {
    const current = read();
    const next: CheckoutDraft = { ...current, ...change };
    delete next.idempotencyKey;
    if (change.addressId !== undefined && change.addressId !== current.addressId) {
      delete next.shippingMethodId;
      delete next.paymentMethod;
    }
    if (
      change.shippingMethodId !== undefined &&
      change.shippingMethodId !== current.shippingMethodId
    ) {
      delete next.paymentMethod;
    }
    write(next);
  },

  /** The key of the place-order attempt in progress; made on first use. */
  attemptKey(): string {
    const current = read();
    if (current.idempotencyKey !== undefined) return current.idempotencyKey;
    const idempotencyKey = crypto.randomUUID();
    write({ ...current, idempotencyKey });
    return idempotencyKey;
  },

  /** The API answered the attempt (either way): the next attempt is a new one. */
  endAttempt(): void {
    const next = { ...read() };
    delete next.idempotencyKey;
    write(next);
  },

  clear(): void {
    write(EMPTY);
  },

  /** Tests only. */
  resetCache(): void {
    cache = null;
  },
};

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useCheckoutDraft(): CheckoutDraft {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}
