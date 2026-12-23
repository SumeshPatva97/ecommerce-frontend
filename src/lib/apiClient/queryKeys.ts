/** Central query key factory (FRONTEND_STRUCTURE.md §9.2). Listing keys take `listingKey(params)`. */
export const qk = {
  settings: () => ['settings', 'public'] as const,
  categories: {
    tree: () => ['categories', 'tree'] as const,
    detail: (slug: string) => ['categories', 'detail', slug] as const,
  },
  collections: {
    list: (featured: boolean) => ['collections', 'list', { featured }] as const,
    detail: (slug: string) => ['collections', 'detail', slug] as const,
  },
  banners: (placement: string) => ['banners', placement] as const,
  products: {
    list: (scope: string, page: number, sort: string | null) =>
      ['products', 'list', scope, page, sort] as const,
    facets: (scope: string) => ['products', 'facets', scope] as const,
    rail: (name: string) => ['products', 'rail', name] as const,
    detail: (slug: string) => ['products', 'detail', slug] as const,
    related: (slug: string) => ['products', 'related', slug] as const,
    reviews: (slug: string, page: number) => ['products', 'reviews', slug, page] as const,
  },
  serviceability: (pincode: string) => ['shipping', 'serviceability', pincode] as const,
};

/**
 * How long a cached answer counts as fresh. A response that carries a price is kept for 30 s only:
 * the owner's decision of 2026-12-23 (FR-PRM-004) limits a stale promoted price to one minute, and
 * the API sends those responses with `max-age=30`. FRONTEND_STRUCTURE.md §9.2 proposed 5 minutes
 * for the whole catalogue; that remains for data without prices.
 */
export const STALE = {
  catalog: 5 * 60_000,
  priced: 30_000,
} as const;
