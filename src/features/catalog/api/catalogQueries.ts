import { useQuery } from '@tanstack/react-query';

import { qk, STALE } from '@/lib/apiClient';

import {
  getBrands,
  getCategory,
  getCategoryTree,
  getCollection,
  getCollections,
} from './catalogApi';

export function useCategoryTree() {
  return useQuery({
    queryKey: qk.categories.tree(),
    queryFn: ({ signal }) => getCategoryTree(signal),
    staleTime: STALE.catalog,
  });
}

export function useCategory(slug: string) {
  return useQuery({
    queryKey: qk.categories.detail(slug),
    queryFn: ({ signal }) => getCategory(slug, signal),
    staleTime: STALE.catalog,
  });
}

export function useCollections(options: { featured: boolean }) {
  return useQuery({
    queryKey: qk.collections.list(options.featured),
    queryFn: ({ signal }) => getCollections(options, signal),
    staleTime: STALE.catalog,
  });
}

export function useCollection(slug: string) {
  return useQuery({
    queryKey: qk.collections.detail(slug),
    queryFn: ({ signal }) => getCollection(slug, signal),
    staleTime: STALE.catalog,
  });
}

/** All brands in one answer; a brand page finds its own brand in it by slug. */
export function useBrands() {
  return useQuery({
    queryKey: ['brands', 'list'] as const,
    queryFn: ({ signal }) => getBrands(signal),
    staleTime: STALE.catalog,
  });
}
