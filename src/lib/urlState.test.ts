import { describe, expect, it } from 'vitest';

import {
  EMPTY_LISTING,
  clearFilters,
  countActiveFilters,
  listingKey,
  parseListingParams,
  serializeListingParams,
  toApiParams,
  withFilters,
  withPage,
} from './urlState';

const parse = (query: string) => parseListingParams(new URLSearchParams(query));

describe('parseListingParams', () => {
  it('returns the defaults for an empty query', () => {
    expect(parse('')).toEqual(EMPTY_LISTING);
  });

  it('reads every documented parameter', () => {
    const p = parse(
      'page=2&sort=price_asc&q=kundan&minPrice=500&maxPrice=2500&brand=b,a&collection=bridal-edit&category=jhumkas&availability=in_stock&material=silver,brass&attributes=plating:rose-gold|gold;occasion:bridal',
    );
    expect(p).toMatchObject({
      page: 2,
      sort: 'price_asc',
      q: 'kundan',
      minPrice: 500,
      maxPrice: 2500,
      brand: ['a', 'b'],
      collection: ['bridal-edit'],
      category: 'jhumkas',
      inStockOnly: true,
      attributes: {
        material: ['brass', 'silver'],
        plating: ['gold', 'rose-gold'],
        occasion: ['bridal'],
      },
    });
  });

  it('falls back to page 1 for zero, negative, fractional and non-numeric pages (rule 4)', () => {
    for (const bad of ['0', '-3', '1.5', 'abc', '']) expect(parse(`page=${bad}`).page).toBe(1);
  });

  it('drops values that are not what the API accepts', () => {
    const p = parse(
      'sort=cheapest&brand=Good,b@d,ok&minPrice=-5&maxPrice=1e3&category=Not%20A%20Slug&availability=maybe',
    );
    expect(p.sort).toBeNull();
    expect(p.brand).toEqual(['good', 'ok']);
    expect(p.minPrice).toBeNull();
    expect(p.maxPrice).toBeNull();
    expect(p.category).toBeNull();
    expect(p.inStockOnly).toBe(false);
  });

  it('swaps a price range given the wrong way round', () => {
    expect(parse('minPrice=3000&maxPrice=1000')).toMatchObject({ minPrice: 1000, maxPrice: 3000 });
  });

  it('keeps parameters it does not own, in order (rule 5)', () => {
    expect(parse('utm_source=mail&page=2&gclid=abc').extra).toEqual([
      ['utm_source', 'mail'],
      ['gclid', 'abc'],
    ]);
  });
});

describe('serializeListingParams', () => {
  it('writes nothing for the defaults', () => {
    expect(serializeListingParams(EMPTY_LISTING)).toBe('');
  });

  it('gives identical URLs for identical filter states (rule 1)', () => {
    const a = serializeListingParams(
      parse('brand=b,a,b&material=silver,brass&sort=price_asc&minPrice=500'),
    );
    const b = serializeListingParams(
      parse('minPrice=500&sort=price_asc&material=brass,silver&brand=a,b'),
    );
    expect(a).toBe(b);
    expect(a).toBe('brand=a%2Cb&material=brass%2Csilver&minPrice=500&sort=price_asc');
  });

  it('round-trips, with foreign parameters after its own', () => {
    const query = serializeListingParams(
      parse('utm_source=mail&page=3&attributes=plating:gold&availability=in_stock'),
    );
    expect(query).toBe('attributes=plating%3Agold&availability=in_stock&page=3&utm_source=mail');
    expect(serializeListingParams(parse(query))).toBe(query);
  });

  it('omits page 1', () => {
    expect(serializeListingParams(parse('page=1&brand=a'))).toBe('brand=a');
  });
});

describe('changing the listing', () => {
  it('goes back to page 1 when a filter or the sort changes (rule 2)', () => {
    const p = parse('page=4&brand=a');
    expect(withFilters(p, { inStockOnly: true }).page).toBe(1);
    expect(withFilters(p, { sort: 'newest' }).page).toBe(1);
  });

  it('keeps every other parameter when the page changes (rule 2)', () => {
    const p = withPage(parse('brand=a&sort=price_desc&q=ring&utm_source=x'), 2);
    expect(serializeListingParams(p)).toBe('brand=a&page=2&q=ring&sort=price_desc&utm_source=x');
  });

  it('clears the filters but keeps the search text, the sort and foreign parameters', () => {
    const p = clearFilters(
      parse('page=3&brand=a&minPrice=100&material=brass&q=ring&sort=newest&utm_source=x'),
    );
    expect(serializeListingParams(p)).toBe('q=ring&sort=newest&utm_source=x');
  });

  it('counts the filters in force; a price range counts once', () => {
    expect(countActiveFilters(EMPTY_LISTING)).toBe(0);
    expect(
      countActiveFilters(
        parse(
          'brand=a,b&minPrice=1&maxPrice=9&availability=in_stock&material=brass&sort=newest&q=x',
        ),
      ),
    ).toBe(5);
  });
});

describe('listingKey and toApiParams', () => {
  it('ignores foreign parameters in the cache key', () => {
    expect(listingKey(parse('brand=a&utm_source=x'))).toBe(listingKey(parse('brand=a')));
  });

  it('sends the API its own parameter forms', () => {
    expect(
      toApiParams(
        parse(
          'brand=b,a&material=brass&attributes=plating:gold|rose-gold&minPrice=500&availability=in_stock&q=ring',
        ),
      ),
    ).toEqual({
      q: 'ring',
      category: undefined,
      brand: 'a,b',
      collection: undefined,
      material: 'brass',
      gemstone: undefined,
      attributes: 'plating:gold|rose-gold',
      minPrice: 500,
      maxPrice: undefined,
      availability: 'in_stock',
    });
  });
});
