import { api } from '@/lib/apiClient';
import { toApiParams, type ListingParams } from '@/lib/urlState';

import type {
  Facets,
  ListingMeta,
  ListingScope,
  ProductCardDto,
  ProductDetail,
  Review,
  ReviewsMeta,
} from '../types';

/** The page's fixed scope wins over a filter of the same kind. */
function filterParams(scope: ListingScope, params: ListingParams) {
  return {
    ...toApiParams(params),
    ...(scope.category === undefined ? {} : { category: scope.category }),
    ...(scope.collection === undefined ? {} : { collection: scope.collection }),
    ...(scope.brand === undefined ? {} : { brand: scope.brand }),
  };
}

export type ProductPage = { items: ProductCardDto[]; meta: ListingMeta | undefined };

export async function getProducts(
  scope: ListingScope,
  params: ListingParams,
  signal?: AbortSignal,
): Promise<ProductPage> {
  const result = await api.get<ProductCardDto[], ListingMeta>('/products', {
    params: {
      ...filterParams(scope, params),
      page: params.page > 1 ? params.page : undefined,
      sort: params.sort ?? undefined,
    },
    signal,
  });
  return { items: result.data, meta: result.meta };
}

export async function getFacets(
  scope: ListingScope,
  params: ListingParams,
  signal?: AbortSignal,
): Promise<Facets> {
  return (
    await api.get<Facets>('/products/facets', { params: filterParams(scope, params), signal })
  ).data;
}

export type RailQuery = {
  sort?: 'newest' | 'best_selling';
  isNewArrival?: boolean;
  isFeatured?: boolean;
  limit: number;
};

export async function getProductRail(
  query: RailQuery,
  signal?: AbortSignal,
): Promise<ProductCardDto[]> {
  return (
    await api.get<ProductCardDto[]>('/products', {
      params: {
        sort: query.sort,
        isNewArrival: query.isNewArrival ? 'true' : undefined,
        isFeatured: query.isFeatured ? 'true' : undefined,
        limit: query.limit,
      },
      signal,
    })
  ).data;
}

export async function getProduct(slug: string, signal?: AbortSignal): Promise<ProductDetail> {
  return (await api.get<ProductDetail>(`/products/${encodeURIComponent(slug)}`, { signal })).data;
}

export async function getRelatedProducts(
  slug: string,
  signal?: AbortSignal,
): Promise<ProductCardDto[]> {
  return (
    await api.get<ProductCardDto[]>(`/products/${encodeURIComponent(slug)}/related`, {
      params: { limit: 8 },
      signal,
    })
  ).data;
}

export type ReviewPage = { items: Review[]; meta: ReviewsMeta | undefined };

export async function getReviews(
  slug: string,
  page: number,
  signal?: AbortSignal,
): Promise<ReviewPage> {
  const result = await api.get<Review[], ReviewsMeta>(
    `/products/${encodeURIComponent(slug)}/reviews`,
    { params: { page: page > 1 ? page : undefined, limit: 5 }, signal },
  );
  return { items: result.data, meta: result.meta };
}
