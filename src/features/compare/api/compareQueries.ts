import { useQueries } from '@tanstack/react-query';

import { qk, STALE } from '@/lib/apiClient';

import { getComparedProduct } from './compareApi';

/**
 * One product-detail request per compared product (at most four). The key is the product page's
 * own, so a product the visitor has just looked at is not asked for twice.
 */
export function useComparedProducts(slugs: readonly string[]) {
  return useQueries({
    queries: slugs.map((slug) => ({
      queryKey: qk.products.detail(slug),
      queryFn: ({ signal }: { signal: AbortSignal }) => getComparedProduct(slug, signal),
      staleTime: STALE.priced,
    })),
  });
}
