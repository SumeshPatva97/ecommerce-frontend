import { describe, expect, it } from 'vitest';

import { simpleProduct, variableProduct } from '../../../tests/msw/fixtures';
import type { ProductImage } from './types';
import { findVariant, imagesFor, initialVariant, selectValue, valueState } from './variants';

const bySku = (sku: string) => variableProduct.variants.find((v) => v.sku === sku)!;

describe('initialVariant', () => {
  it('prefers the SKU from the URL, whatever its letter case', () => {
    expect(initialVariant(variableProduct, 'ring-slv-l')?.id).toBe('v-sl');
  });

  it('falls back to the variant the API selected when the SKU is unknown or absent', () => {
    expect(initialVariant(variableProduct, 'NOPE')?.id).toBe('v-gs');
    expect(initialVariant(variableProduct, null)?.id).toBe('v-gs');
  });

  it('returns null for a product without variants', () => {
    expect(
      initialVariant({ ...simpleProduct, variants: [], selectedVariantId: null }, null),
    ).toBeNull();
  });
});

describe('findVariant', () => {
  it('needs a value for every axis', () => {
    expect(findVariant(variableProduct, { colour: 'silver' })).toBeNull();
    expect(findVariant(variableProduct, { colour: 'silver', size: 'large' })?.id).toBe('v-sl');
    expect(findVariant(variableProduct, { colour: 'gold', size: 'large' })).toBeNull();
  });
});

describe('selectValue', () => {
  it('moves to the exact combination when it is sold', () => {
    expect(selectValue(variableProduct, bySku('RING-GLD-S'), 'colour', 'silver').id).toBe('v-ss');
  });

  it('moves to a variant that exists when the exact combination is not sold', () => {
    // Gold / Large does not exist: picking "Large" from Gold / Small lands on Silver / Large.
    expect(selectValue(variableProduct, bySku('RING-GLD-S'), 'size', 'large').id).toBe('v-sl');
  });

  it('prefers a variant in stock among those with the picked value', () => {
    // From Silver / Large, "Small" exists exactly (Silver / Small, sold out): the exact match wins.
    expect(selectValue(variableProduct, bySku('RING-SLV-L'), 'size', 'small').id).toBe('v-ss');
    // From Gold / Small, picking colour "gold" again stays where it is.
    expect(selectValue(variableProduct, bySku('RING-GLD-S'), 'colour', 'gold').id).toBe('v-gs');
  });
});

describe('valueState', () => {
  it('tells available, sold out and not offered apart', () => {
    const current = bySku('RING-GLD-S');
    expect(valueState(variableProduct, current, 'colour', 'gold')).toBe('available');
    expect(valueState(variableProduct, current, 'colour', 'silver')).toBe('out-of-stock');
    expect(valueState(variableProduct, current, 'size', 'large')).toBe('not-offered');
  });
});

describe('imagesFor', () => {
  const image = (id: string): ProductImage => ({
    id,
    variantId: null,
    publicId: id,
    url: `https://img.test/${id}`,
    thumbUrl: `https://img.test/t/${id}`,
    zoomUrl: `https://img.test/z/${id}`,
    altText: null,
    sortOrder: 0,
  });
  const product = { ...variableProduct, images: [image('a'), image('b'), image('c')] };

  it("returns the variant's images in the order the API gave", () => {
    const variant = { ...bySku('RING-SLV-L'), imageIds: ['c', 'a'] };
    expect(imagesFor(product, variant).map((i) => i.id)).toEqual(['c', 'a']);
  });

  it('falls back to every image when the variant names none, or only unknown ones', () => {
    expect(imagesFor(product, { ...bySku('RING-SLV-L'), imageIds: [] }).map((i) => i.id)).toEqual([
      'a',
      'b',
      'c',
    ]);
    expect(imagesFor(product, { ...bySku('RING-SLV-L'), imageIds: ['zzz'] })).toHaveLength(3);
    expect(imagesFor(product, null)).toHaveLength(3);
  });
});
