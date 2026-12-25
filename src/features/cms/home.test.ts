import { describe, expect, it } from 'vitest';

import { readHomeBlocks } from './home';

describe('readHomeBlocks', () => {
  it('keeps the API order and reads each known type', () => {
    const blocks = readHomeBlocks({
      sections: [
        { key: 'text', type: 'RICH_TEXT', title: null, content: { html: '<p>Hi</p>' } },
        { key: 'hero', type: 'HERO_CAROUSEL', title: null, content: {} },
        {
          key: 'cats',
          type: 'CATEGORY_TILES',
          title: 'Shop',
          content: { items: [{ categoryId: 'c-1' }, { categoryId: 7 }, 'x'] },
        },
        { key: 'cols', type: 'COLLECTION_TILES', title: null, content: { collectionIds: [] } },
        {
          key: 'rail',
          type: 'PRODUCT_RAIL',
          title: null,
          content: { title: 'Bestsellers', source: 'best', limit: 0, viewAllUrl: '//evil' },
        },
        { key: 'promo', type: 'PROMO_BANNER', title: null, content: {} },
      ],
    });
    expect(blocks).toEqual([
      { key: 'text', title: null, type: 'RICH_TEXT', html: '<p>Hi</p>' },
      { key: 'hero', title: null, type: 'HERO_CAROUSEL' },
      { key: 'cats', title: 'Shop', type: 'CATEGORY_TILES', categoryIds: ['c-1'] },
      { key: 'cols', title: null, type: 'COLLECTION_TILES', collectionIds: null },
      {
        key: 'rail',
        title: 'Bestsellers',
        type: 'PRODUCT_RAIL',
        source: 'BEST_SELLERS',
        limit: 1,
        viewAllPath: null,
      },
      { key: 'promo', title: null, type: 'PROMO_BANNER' },
    ]);
  });

  it('defaults and caps the rail limit', () => {
    const limitOf = (limit: unknown) => {
      const [block] = readHomeBlocks({
        sections: [{ key: 'r', type: 'PRODUCT_RAIL', content: { source: 'NEW_ARRIVALS', limit } }],
      });
      return block?.type === 'PRODUCT_RAIL' ? block.limit : undefined;
    };
    expect(limitOf(undefined)).toBe(8);
    expect(limitOf('12')).toBe(8);
    expect(limitOf(12.7)).toBe(12);
    expect(limitOf(999)).toBe(24);
  });

  it('skips unknown types, unusable content and anything that is not a section', () => {
    expect(
      readHomeBlocks({
        sections: [
          null,
          'RICH_TEXT',
          { key: 'a', type: 'TESTIMONIALS', content: {} },
          { key: 'b', type: 'rich_text', content: { html: '<p>x</p>' } },
          { key: 'c', type: 'RICH_TEXT', content: { html: 42 } },
          { key: 'd', type: 'RICH_TEXT', content: { html: '   ' } },
          { key: 'e', type: 'PRODUCT_RAIL', content: { source: 'COLLECTION' } },
          { key: 'f', type: 'PRODUCT_RAIL', content: {} },
        ],
      }),
    ).toEqual([]);
  });

  it('reads a broken or empty answer as no blocks', () => {
    expect(readHomeBlocks(undefined)).toEqual([]);
    expect(readHomeBlocks(null)).toEqual([]);
    expect(readHomeBlocks({ sections: 'none' })).toEqual([]);
    expect(readHomeBlocks({ sections: [] })).toEqual([]);
  });

  it('gives a block without a key one from its position', () => {
    const [block] = readHomeBlocks({ sections: [{ type: 'PROMO_BANNER', content: null }] });
    expect(block).toEqual({ key: 'block-0', title: null, type: 'PROMO_BANNER' });
  });
});
