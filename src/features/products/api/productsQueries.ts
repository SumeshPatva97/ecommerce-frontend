import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { qk, STALE } from '@/lib/apiClient';
import { listingKey, type ListingParams } from '@/lib/urlState';

import type { ListingScope } from '../types';
import {
  getFacets,
  getProduct,
  getProductRail,
  getProducts,
  getRelatedProducts,
  getReviews,
  type RailQuery,
} from './productsApi';

function scopeKey(scope: ListingScope, params: ListingParams): string {
  return `${scope.category ?? ''}|${scope.collection ?? ''}|${scope.brand ?? ''}|${listingKey({ ...params, page: 1, sort: null })}`;
}

export function useProductListing(scope: ListingScope, params: ListingParams, enabled = true) {
  return useQuery({
    queryKey: qk.products.list(scopeKey(scope, params), params.page, params.sort),
    queryFn: ({ signal }) => getProducts(scope, params, signal),
    // The previous page stays on screen while the next one loads (no layout jump).
    placeholderData: keepPreviousData,
    staleTime: STALE.priced,
    enabled,
  });
}

export function useFacets(scope: ListingScope, params: ListingParams, enabled = true) {
  return useQuery({
    queryKey: qk.products.facets(scopeKey(scope, params)),
    queryFn: ({ signal }) => getFacets(scope, params, signal),
    placeholderData: keepPreviousData,
    staleTime: STALE.priced,
    enabled,
  });
}

export function useProductRail(name: string, query: RailQuery) {
  return useQuery({
    queryKey: qk.products.rail(name),
    queryFn: ({ signal }) => getProductRail(query, signal),
    staleTime: STALE.priced,
  });
}

export function useProduct(slug: string) {
  return useQuery({
    queryKey: qk.products.detail(slug),
    queryFn: ({ signal }) => getProduct(slug, signal),
    staleTime: STALE.priced,
  });
}

export function useRelatedProducts(slug: string) {
  return useQuery({
    queryKey: qk.products.related(slug),
    queryFn: ({ signal }) => getRelatedProducts(slug, signal),
    staleTime: STALE.priced,
  });
}

export function useReviews(slug: string, page: number) {
  return useQuery({
    queryKey: qk.products.reviews(slug, page),
    queryFn: ({ signal }) => getReviews(slug, page, signal),
    placeholderData: keepPreviousData,
    staleTime: STALE.catalog,
  });
}
