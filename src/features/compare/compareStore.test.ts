import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { COMPARE_KEY, compareStore, MAX_COMPARE, useCompareEntries } from './compareStore';

const earrings = { slug: 'earrings', name: 'Earrings' };
const necklaces = { slug: 'necklaces', name: 'Necklaces' };

const stored = (): unknown => JSON.parse(window.localStorage.getItem(COMPARE_KEY) ?? 'null');
const slugs = (): string[] => compareStore.entries().map((entry) => entry.slug);

afterEach(() => {
  window.localStorage.clear();
  compareStore.resetCache();
});

describe('compare store', () => {
  it('keeps the list in localStorage under sf.compare.v1, slugs and category only', () => {
    expect(COMPARE_KEY).toBe('sf.compare.v1');
    expect(compareStore.add('kundan-pearl-jhumkas', earrings)).toBe('added');
    expect(compareStore.add('classic-pearl-studs', earrings)).toBe('added');
    expect(stored()).toEqual([
      { slug: 'kundan-pearl-jhumkas', category: earrings },
      { slug: 'classic-pearl-studs', category: earrings },
    ]);
    expect(compareStore.has('classic-pearl-studs')).toBe(true);
    expect(compareStore.category()).toEqual(earrings);
  });

  it('does not add a product twice', () => {
    compareStore.add('kundan-pearl-jhumkas', earrings);
    expect(compareStore.add('kundan-pearl-jhumkas', earrings)).toBe('present');
    expect(slugs()).toEqual(['kundan-pearl-jhumkas']);
  });

  it('holds four products at most and refuses the fifth without replacing anything', () => {
    expect(MAX_COMPARE).toBe(4);
    for (const slug of ['a', 'b', 'c', 'd']) expect(compareStore.add(slug, earrings)).toBe('added');
    expect(compareStore.add('e', earrings)).toBe('full');
    expect(slugs()).toEqual(['a', 'b', 'c', 'd']);
  });

  it('replaces the oldest product only when asked to', () => {
    for (const slug of ['a', 'b', 'c', 'd']) compareStore.add(slug, earrings);
    expect(compareStore.replaceOldest('e', earrings)).toBe('added');
    expect(slugs()).toEqual(['b', 'c', 'd', 'e']);
    expect(compareStore.replaceOldest('e', earrings)).toBe('present');
    expect(compareStore.replaceOldest('f', necklaces)).toBe('other-category');
    expect(slugs()).toEqual(['b', 'c', 'd', 'e']);
  });

  it('simply adds when "replace the oldest" meets a list that has room again', () => {
    compareStore.add('a', earrings);
    expect(compareStore.replaceOldest('b', earrings)).toBe('added');
    expect(slugs()).toEqual(['a', 'b']);
  });

  it('keeps a comparison within one top-level category', () => {
    compareStore.add('kundan-pearl-jhumkas', earrings);
    expect(compareStore.add('temple-necklace', necklaces)).toBe('other-category');
    expect(slugs()).toEqual(['kundan-pearl-jhumkas']);
    // A product whose category is not known fits any list.
    expect(compareStore.add('loose-piece', null)).toBe('added');
    expect(compareStore.category()).toEqual(earrings);
  });

  it('starts a new comparison with one product', () => {
    compareStore.add('kundan-pearl-jhumkas', earrings);
    compareStore.startWith('temple-necklace', necklaces);
    expect(stored()).toEqual([{ slug: 'temple-necklace', category: necklaces }]);
  });

  it('removes one product, and the storage entry with the last one', () => {
    compareStore.add('a', earrings);
    compareStore.add('b', earrings);
    compareStore.remove('a');
    expect(slugs()).toEqual(['b']);
    compareStore.remove('not-in-the-list');
    expect(slugs()).toEqual(['b']);
    compareStore.remove('b');
    expect(window.localStorage.getItem(COMPARE_KEY)).toBeNull();
    compareStore.add('c', earrings);
    compareStore.clear();
    expect(window.localStorage.getItem(COMPARE_KEY)).toBeNull();
    expect(compareStore.entries()).toEqual([]);
  });

  it('refuses a slug the API could not have sent', () => {
    for (const slug of ['', 'Kundan', '../admin', 'a b', 'a--b', '-a', 'a/b', 'a'.repeat(161)]) {
      expect(compareStore.add(slug, earrings), slug).toBe('invalid');
    }
    expect(window.localStorage.getItem(COMPARE_KEY)).toBeNull();
  });

  it('drops a category that is not well formed and keeps the product', () => {
    compareStore.add('a', { slug: '../x', name: 'Bad' });
    compareStore.add('b', { slug: 'earrings', name: '   ' });
    expect(stored()).toEqual([
      { slug: 'a', category: null },
      { slug: 'b', category: null },
    ]);
  });

  it.each([
    ['text that is not JSON', '{not json'],
    ['a string', '"kundan-pearl-jhumkas"'],
    ['an object', '{"slug":"kundan-pearl-jhumkas"}'],
    ['null', 'null'],
    ['a number', '4'],
  ])('reads %s in storage as an empty list', (_name, raw) => {
    window.localStorage.setItem(COMPARE_KEY, raw);
    expect(compareStore.entries()).toEqual([]);
  });

  it('keeps only the well-formed entries of what it finds in storage, four at most', () => {
    window.localStorage.setItem(
      COMPARE_KEY,
      JSON.stringify([
        { slug: 'a', category: earrings, price: '1.00', extra: { deep: true } },
        null,
        'b',
        42,
        ['c'],
        { slug: '<img src=x onerror=alert(1)>' },
        { slug: 'javascript:alert(1)' },
        { slug: '../../admin' },
        { slug: 7 },
        { slug: 'a', category: necklaces },
        { slug: 'b', category: 'earrings' },
        { slug: 'c', category: { slug: 'Not A Slug', name: 'X' } },
        { slug: 'd', category: { slug: 'earrings', name: `  ${'N'.repeat(400)}  ` } },
        { slug: 'e', category: earrings },
        { slug: 'f', category: earrings },
      ]),
    );
    expect(compareStore.entries()).toEqual([
      { slug: 'a', category: earrings },
      { slug: 'b', category: null },
      { slug: 'c', category: null },
      { slug: 'd', category: { slug: 'earrings', name: 'N'.repeat(150) } },
    ]);
  });

  it('gives React the same list until something changes', () => {
    compareStore.add('a', earrings);
    const first = compareStore.entries();
    expect(compareStore.entries()).toBe(first);
    compareStore.add('a', earrings);
    expect(compareStore.entries()).toBe(first);
    compareStore.add('b', earrings);
    expect(compareStore.entries()).not.toBe(first);
  });

  it('re-renders its readers on a change, also one made in another tab', () => {
    const { result } = renderHook(() => useCompareEntries());
    expect(result.current).toEqual([]);

    act(() => void compareStore.add('a', earrings));
    expect(result.current.map((entry) => entry.slug)).toEqual(['a']);

    const fromOtherTab = JSON.stringify([
      { slug: 'a', category: earrings },
      { slug: 'z', category: earrings },
    ]);
    act(() => {
      window.localStorage.setItem(COMPARE_KEY, fromOtherTab);
      window.dispatchEvent(new StorageEvent('storage', { key: COMPARE_KEY }));
    });
    expect(result.current.map((entry) => entry.slug)).toEqual(['a', 'z']);

    // Another key is none of its business.
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'sf.guestCart.v1' }));
    });
    expect(result.current.map((entry) => entry.slug)).toEqual(['a', 'z']);
  });

  it('keeps working for this page when storage refuses to write', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    expect(compareStore.add('a', earrings)).toBe('added');
    expect(slugs()).toEqual(['a']);
    expect(window.localStorage.getItem(COMPARE_KEY)).toBeNull();
  });
});
