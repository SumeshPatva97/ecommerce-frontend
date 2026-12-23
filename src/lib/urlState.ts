/**
 * Listing state lives in the URL (FRONTEND_STRUCTURE.md §10): filters, sort and page are parsed
 * from the query string and written back in one canonical form, so the same filter state always
 * produces the same URL.
 *
 * Deviation from §10.1, on purpose: `material` and `gemstone` are plain keys as documented, but
 * every other attribute filter travels in one `attributes` parameter in the API's own format
 * (`code:value|value;code2:value`). Attributes are created in the admin panel, so the storefront
 * cannot know which unknown key is an attribute and which is a campaign parameter that must be
 * kept untouched (rule 5).
 */
export const SORT_KEYS = [
  'relevance',
  'newest',
  'price_asc',
  'price_desc',
  'best_selling',
  'rating_desc',
  'name_asc',
] as const;
export type SortKey = (typeof SORT_KEYS)[number];

export type ListingParams = {
  /** 1-based. */
  page: number;
  /** null = the API's default order for this listing. */
  sort: SortKey | null;
  q: string | null;
  /** Whole rupees. */
  minPrice: number | null;
  maxPrice: number | null;
  brand: string[];
  collection: string[];
  category: string | null;
  inStockOnly: boolean;
  /** Attribute code → value slugs. `material` and `gemstone` are ordinary entries here. */
  attributes: Record<string, string[]>;
  /** Parameters this module does not own (utm_*, gclid, …): kept as they are. */
  extra: [string, string][];
};

export const EMPTY_LISTING: ListingParams = {
  page: 1,
  sort: null,
  q: null,
  minPrice: null,
  maxPrice: null,
  brand: [],
  collection: [],
  category: null,
  inStockOnly: false,
  attributes: {},
  extra: [],
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ATTRIBUTE_CODE = /^[a-z0-9_-]{1,50}$/;
const DIRECT_ATTRIBUTES = ['gemstone', 'material'] as const;
const OWN_KEYS = new Set<string>([
  'page',
  'sort',
  'q',
  'minPrice',
  'maxPrice',
  'brand',
  'collection',
  'category',
  'availability',
  'attributes',
  ...DIRECT_ATTRIBUTES,
]);

function slugList(raw: string | null, separator: string): string[] {
  if (raw === null) return [];
  const values = raw
    .split(separator)
    .map((value) => value.trim().toLowerCase())
    .filter((value) => SLUG.test(value));
  return [...new Set(values)].sort();
}

function rupees(raw: string | null): number | null {
  if (raw === null || !/^\d{1,9}$/.test(raw.trim())) return null;
  return Number(raw.trim());
}

function parseAttributes(sp: URLSearchParams): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const add = (code: string, values: string[]): void => {
    if (values.length === 0) return;
    out[code] = [...new Set([...(out[code] ?? []), ...values])].sort();
  };
  for (const code of DIRECT_ATTRIBUTES) add(code, slugList(sp.get(code), ','));
  for (const part of (sp.get('attributes') ?? '').split(';')) {
    const separator = part.indexOf(':');
    if (separator <= 0) continue;
    const code = part.slice(0, separator).trim().toLowerCase();
    if (!ATTRIBUTE_CODE.test(code)) continue;
    add(code, slugList(part.slice(separator + 1), '|'));
  }
  return out;
}

export function parseListingParams(sp: URLSearchParams): ListingParams {
  const page = Number(sp.get('page'));
  const sort = sp.get('sort');
  const q = sp.get('q')?.trim() ?? '';
  const category = sp.get('category')?.trim().toLowerCase() ?? '';
  let minPrice = rupees(sp.get('minPrice'));
  let maxPrice = rupees(sp.get('maxPrice'));
  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
    [minPrice, maxPrice] = [maxPrice, minPrice];
  }
  return {
    page: Number.isInteger(page) && page >= 1 ? page : 1,
    sort: (SORT_KEYS as readonly string[]).includes(sort ?? '') ? (sort as SortKey) : null,
    q: q === '' ? null : q.slice(0, 100),
    minPrice,
    maxPrice,
    brand: slugList(sp.get('brand'), ','),
    collection: slugList(sp.get('collection'), ','),
    category: SLUG.test(category) ? category : null,
    inStockOnly: sp.get('availability') === 'in_stock',
    attributes: parseAttributes(sp),
    extra: [...sp.entries()].filter(([key]) => !OWN_KEYS.has(key)),
  };
}

function attributesParam(attributes: Record<string, string[]>): string | null {
  const parts = Object.keys(attributes)
    .filter((code) => !(DIRECT_ATTRIBUTES as readonly string[]).includes(code))
    .sort()
    .map((code) => [code, attributes[code] ?? []] as const)
    .filter(([, values]) => values.length > 0)
    .map(([code, values]) => `${code}:${[...values].sort().join('|')}`);
  return parts.length === 0 ? null : parts.join(';');
}

/** The listing's own parameters as sorted key/value pairs, defaults left out. */
function ownEntries(p: ListingParams): [string, string][] {
  const entries: [string, string][] = [];
  const put = (key: string, value: string | null): void => {
    if (value !== null && value !== '') entries.push([key, value]);
  };
  put('attributes', attributesParam(p.attributes));
  put('availability', p.inStockOnly ? 'in_stock' : null);
  put('brand', [...p.brand].sort().join(','));
  put('category', p.category);
  put('collection', [...p.collection].sort().join(','));
  for (const code of DIRECT_ATTRIBUTES) put(code, [...(p.attributes[code] ?? [])].sort().join(','));
  put('maxPrice', p.maxPrice === null ? null : String(p.maxPrice));
  put('minPrice', p.minPrice === null ? null : String(p.minPrice));
  put('page', p.page > 1 ? String(p.page) : null);
  put('q', p.q);
  put('sort', p.sort);
  return entries.sort(([a], [b]) => a.localeCompare(b));
}

/** Canonical query string without the leading "?"; '' when nothing is set. */
export function serializeListingParams(p: ListingParams): string {
  const sp = new URLSearchParams();
  for (const [key, value] of ownEntries(p)) sp.set(key, value);
  for (const [key, value] of p.extra) sp.append(key, value);
  return sp.toString();
}

/** Rule 2: changing a filter or the sort goes back to page 1; changing the page keeps the rest. */
export function withFilters(
  p: ListingParams,
  change: Partial<Omit<ListingParams, 'page'>>,
): ListingParams {
  return { ...p, ...change, page: 1 };
}

export function withPage(p: ListingParams, page: number): ListingParams {
  return { ...p, page: Math.max(1, Math.trunc(page)) };
}

/** Every filter off; the search text, the sort and foreign parameters stay. */
export function clearFilters(p: ListingParams): ListingParams {
  return { ...EMPTY_LISTING, q: p.q, sort: p.sort, extra: p.extra };
}

export function toggleValue(values: readonly string[], value: string): string[] {
  return values.includes(value) ? values.filter((v) => v !== value) : [...values, value].sort();
}

export function countActiveFilters(p: ListingParams): number {
  return (
    p.brand.length +
    p.collection.length +
    (p.category === null ? 0 : 1) +
    (p.inStockOnly ? 1 : 0) +
    (p.minPrice === null && p.maxPrice === null ? 0 : 1) +
    Object.values(p.attributes).reduce((sum, values) => sum + values.length, 0)
  );
}

/** A stable value for query keys: identical filter states give an identical key. */
export function listingKey(p: ListingParams): string {
  return new URLSearchParams(ownEntries(p)).toString();
}

/** The listing parameters in the form `GET /products` and `GET /products/facets` take. */
export function toApiParams(p: ListingParams): Record<string, string | number | undefined> {
  return {
    q: p.q ?? undefined,
    category: p.category ?? undefined,
    brand: p.brand.length > 0 ? p.brand.join(',') : undefined,
    collection: p.collection.length > 0 ? p.collection.join(',') : undefined,
    material: p.attributes.material?.join(','),
    gemstone: p.attributes.gemstone?.join(','),
    attributes: attributesParam(p.attributes) ?? undefined,
    minPrice: p.minPrice ?? undefined,
    maxPrice: p.maxPrice ?? undefined,
    availability: p.inStockOnly ? 'in_stock' : undefined,
  };
}
