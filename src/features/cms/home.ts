/**
 * The homepage blocks of `GET /cms/home` (ecommerce-api `cms.service.ts`, `home()`): the active
 * blocks of placement `home`, already in the admin's order (sort order, then creation time):
 * `{ sections: [{ key, type, title, content }] }`. `content` is the block's JSON as the admin
 * saved it; the API checks its links and images and sanitises every `html` string, but does not
 * fix a shape per type. So each block is read here field by field, and a block the storefront
 * cannot show — an unknown type, a type without a section yet, or content it cannot use — is
 * left out instead of breaking the page.
 *
 * Content fields read (CUSTOMER_WEBSITE_LAYOUT §7.1, DATABASE_DESIGN §21.8):
 * - `HERO_CAROUSEL` — the `HOME_HERO` banners; no content needed.
 * - `CATEGORY_TILES` — optional `categoryIds` (or `items[].categoryId`); else every menu category.
 * - `COLLECTION_TILES` — optional `collectionIds`; else the featured collections.
 * - `PRODUCT_RAIL` — `source` `NEW_ARRIVALS` / `BEST_SELLERS` / `FEATURED` (any case), optional
 *   `limit` (1–24, default 8) and `viewAllUrl` (a path of this site).
 * - `PROMO_BANNER` — the `HOME_MID` banners; no content needed.
 * - `RICH_TEXT` — `html`, shown through the allow-list rebuild of `richText.ts`.
 */

export const HOME_BLOCK_TYPES = [
  'HERO_CAROUSEL',
  'CATEGORY_TILES',
  'COLLECTION_TILES',
  'PRODUCT_RAIL',
  'PROMO_BANNER',
  'RICH_TEXT',
] as const;

/** One section of `GET /cms/home` as the API sends it. */
export type CmsHomeSection = {
  key: string;
  type: string;
  title: string | null;
  content: Record<string, unknown>;
};
export type CmsHome = { sections: CmsHomeSection[] };

export type ProductRailSource = 'NEW_ARRIVALS' | 'BEST_SELLERS' | 'FEATURED';

type Base = { key: string; title: string | null };
/** A block the storefront can show, with the content it needs read and checked. */
export type HomeBlock =
  | (Base & { type: 'HERO_CAROUSEL' })
  | (Base & { type: 'CATEGORY_TILES'; categoryIds: string[] | null })
  | (Base & { type: 'COLLECTION_TILES'; collectionIds: string[] | null })
  | (Base & {
      type: 'PRODUCT_RAIL';
      source: ProductRailSource;
      limit: number;
      viewAllPath: string | null;
    })
  | (Base & { type: 'PROMO_BANNER' })
  | (Base & { type: 'RICH_TEXT'; html: string });

const DEFAULT_RAIL_LIMIT = 8;
const MAX_RAIL_LIMIT = 24;
const SITE_PATH = /^\/(?!\/)[^\s\\]*$/;

const RAIL_SOURCES: Readonly<Record<string, ProductRailSource>> = {
  NEW_ARRIVALS: 'NEW_ARRIVALS',
  NEW: 'NEW_ARRIVALS',
  BEST_SELLERS: 'BEST_SELLERS',
  BEST: 'BEST_SELLERS',
  FEATURED: 'FEATURED',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : null;

/** A list of ids, or `null` when the block names none (then the section shows its default). */
function ids(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const list = value.map(text).filter((id): id is string => id !== null);
  return list.length > 0 ? list : null;
}

function categoryIds(content: Record<string, unknown>): string[] | null {
  const direct = ids(content.categoryIds);
  if (direct !== null) return direct;
  if (!Array.isArray(content.items)) return null;
  return ids(content.items.map((item) => (isRecord(item) ? item.categoryId : null)));
}

function railLimit(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_RAIL_LIMIT;
  return Math.min(MAX_RAIL_LIMIT, Math.max(1, Math.trunc(value)));
}

/** A "View all" link only to a path of this site. */
function sitePath(value: unknown): string | null {
  const path = text(value);
  return path !== null && SITE_PATH.test(path) ? path : null;
}

function toBlock(section: Record<string, unknown>, index: number): HomeBlock | null {
  const type = section.type;
  const content = isRecord(section.content) ? section.content : {};
  const base: Base = {
    key: text(section.key) ?? `block-${String(index)}`,
    title: text(section.title) ?? text(content.title),
  };
  switch (type) {
    case 'HERO_CAROUSEL':
    case 'PROMO_BANNER':
      return { ...base, type };
    case 'CATEGORY_TILES':
      return { ...base, type, categoryIds: categoryIds(content) };
    case 'COLLECTION_TILES':
      return { ...base, type, collectionIds: ids(content.collectionIds) };
    case 'PRODUCT_RAIL': {
      const source = RAIL_SOURCES[text(content.source)?.toUpperCase() ?? ''];
      // Manual and collection rails need products the listing cannot ask for yet.
      if (source === undefined) return null;
      return {
        ...base,
        type,
        source,
        limit: railLimit(content.limit),
        viewAllPath: sitePath(content.viewAllUrl),
      };
    }
    case 'RICH_TEXT': {
      const html = typeof content.html === 'string' ? content.html : '';
      return html.trim() === '' ? null : { ...base, type, html };
    }
    default:
      return null;
  }
}

/**
 * The blocks of a `GET /cms/home` answer the storefront can show, in the API's order. Anything
 * that is not a section of a known type with usable content is skipped.
 */
export function readHomeBlocks(home: unknown): HomeBlock[] {
  const sections = isRecord(home) && Array.isArray(home.sections) ? home.sections : [];
  const blocks: HomeBlock[] = [];
  sections.forEach((section, index) => {
    if (!isRecord(section)) return;
    const block = toBlock(section, index);
    if (block !== null) blocks.push(block);
  });
  return blocks;
}
