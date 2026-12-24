import { afterEach, describe, expect, it, vi } from 'vitest';

import { guestViews, MAX_RECENTLY_VIEWED, RECENTLY_VIEWED_KEY } from './guestViews';

/** A well-formed product id (UUID version 4) that differs per number. */
const id = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const A = id(1);
const B = id(2);
const C = id(3);

const stored = (): unknown => JSON.parse(window.localStorage.getItem(RECENTLY_VIEWED_KEY) ?? '[]');
const store = (value: unknown): void =>
  window.localStorage.setItem(
    RECENTLY_VIEWED_KEY,
    typeof value === 'string' ? value : JSON.stringify(value),
  );
const ids = (): string[] => guestViews.list().map((view) => view.productId);

afterEach(() => {
  guestViews.resetCache();
});

describe('guest recently viewed', () => {
  it('keeps product ids and view times under sf.recentlyViewed.v1, newest first', () => {
    guestViews.record(A, new Date('2026-12-24T10:00:00.000Z'));
    guestViews.record(B, new Date('2026-12-24T10:05:00.000Z'));

    expect(RECENTLY_VIEWED_KEY).toBe('sf.recentlyViewed.v1');
    // Nothing but the id and the time: no name, no price.
    expect(stored()).toEqual([
      { productId: B, viewedAt: '2026-12-24T10:05:00.000Z' },
      { productId: A, viewedAt: '2026-12-24T10:00:00.000Z' },
    ]);
  });

  it('moves a product that is viewed again to the front instead of listing it twice', () => {
    guestViews.record(A, new Date('2026-12-24T10:00:00.000Z'));
    guestViews.record(B, new Date('2026-12-24T10:01:00.000Z'));
    guestViews.record(A, new Date('2026-12-24T10:02:00.000Z'));

    expect(guestViews.list()).toEqual([
      { productId: A, viewedAt: '2026-12-24T10:02:00.000Z' },
      { productId: B, viewedAt: '2026-12-24T10:01:00.000Z' },
    ]);
  });

  it('keeps the last 20 and drops the oldest', () => {
    for (let n = 1; n <= MAX_RECENTLY_VIEWED + 3; n += 1) guestViews.record(id(n));

    expect(MAX_RECENTLY_VIEWED).toBe(20);
    expect(ids()).toHaveLength(20);
    expect(ids()[0]).toBe(id(23));
    expect(ids()[19]).toBe(id(4));
    expect(stored()).toHaveLength(20);
  });

  it('refuses an id the API would refuse', () => {
    guestViews.record('p-1');
    guestViews.record('');
    // Version digit 0 is not a UUID the API accepts.
    guestViews.record('00000000-0000-0000-8000-000000000001');

    expect(guestViews.list()).toEqual([]);
    expect(window.localStorage.getItem(RECENTLY_VIEWED_KEY)).toBeNull();
  });

  it('does not trust what it finds in storage', () => {
    store([
      { productId: A, viewedAt: '2026-12-24T10:00:00.000Z', name: '<img onerror=alert(1)>' },
      { productId: A, viewedAt: '2026-12-24T09:00:00.000Z' },
      { productId: 'not-an-id', viewedAt: '2026-12-24T10:00:00.000Z' },
      { productId: 42 },
      'text',
      null,
      { productId: B, viewedAt: 'yesterday' },
      { productId: C, viewedAt: '+275760-09-13T00:00:00.000Z' },
    ]);

    expect(guestViews.list()).toEqual([
      // Unknown fields are dropped, the duplicate is dropped.
      { productId: A, viewedAt: '2026-12-24T10:00:00.000Z' },
      // A time the merge endpoint could not read becomes "long ago" instead of blocking the merge.
      { productId: B, viewedAt: '1970-01-01T00:00:00.000Z' },
      { productId: C, viewedAt: '1970-01-01T00:00:00.000Z' },
    ]);
  });

  it.each([['not json'], ['{"productId":"x"}'], ['null'], ['42']])(
    'reads %s as an empty list',
    (raw) => {
      store(raw);
      expect(guestViews.list()).toEqual([]);
    },
  );

  it('reads at most 20 entries however many are stored', () => {
    store(
      Array.from({ length: 30 }, (_, n) => ({
        productId: id(n + 1),
        viewedAt: '2026-12-24T10:00:00.000Z',
      })),
    );
    expect(ids()).toHaveLength(20);
    expect(ids()[0]).toBe(id(1));
  });

  it('forgets exactly the views that were handed over, not one recorded since', () => {
    guestViews.record(A, new Date('2026-12-24T10:00:00.000Z'));
    guestViews.record(B, new Date('2026-12-24T10:01:00.000Z'));
    const handedOver = guestViews.list();
    // While the merge was on its way: a new product, and A once more.
    guestViews.record(C, new Date('2026-12-24T10:02:00.000Z'));
    guestViews.record(A, new Date('2026-12-24T10:03:00.000Z'));

    guestViews.forget(handedOver);

    expect(guestViews.list()).toEqual([
      { productId: A, viewedAt: '2026-12-24T10:03:00.000Z' },
      { productId: C, viewedAt: '2026-12-24T10:02:00.000Z' },
    ]);
  });

  it('removes the key when nothing is left', () => {
    guestViews.record(A);
    guestViews.forget(guestViews.list());
    expect(window.localStorage.getItem(RECENTLY_VIEWED_KEY)).toBeNull();

    guestViews.record(B);
    guestViews.clear();
    expect(guestViews.list()).toEqual([]);
    expect(window.localStorage.getItem(RECENTLY_VIEWED_KEY)).toBeNull();
  });

  it('returns the same list object until the content changes', () => {
    guestViews.record(A);
    const first = guestViews.list();
    expect(guestViews.list()).toBe(first);

    guestViews.record(B);
    expect(guestViews.list()).not.toBe(first);
  });

  it('notices a change made by another tab', () => {
    guestViews.record(A, new Date('2026-12-24T10:00:00.000Z'));
    store([{ productId: B, viewedAt: '2026-12-24T11:00:00.000Z' }]);
    expect(ids()).toEqual([B]);
  });

  it('keeps working for this page when storage refuses to write', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });

    guestViews.record(A);
    guestViews.record(B);

    expect(ids()).toEqual([B, A]);
    expect(window.localStorage.getItem(RECENTLY_VIEWED_KEY)).toBeNull();
  });

  it('keeps working for this page when storage cannot be read', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });

    expect(guestViews.list()).toEqual([]);
    guestViews.record(A);
    expect(ids()).toEqual([A]);
  });
});
