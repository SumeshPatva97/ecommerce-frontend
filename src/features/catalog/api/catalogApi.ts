import { api } from '@/lib/apiClient';

import type {
  BrandSummary,
  CategoryDetail,
  CategoryNode,
  CollectionDetail,
  CollectionSummary,
} from '../types';

export async function getCategoryTree(signal?: AbortSignal): Promise<CategoryNode[]> {
  return (await api.get<CategoryNode[]>('/categories', { signal })).data;
}

export async function getCategory(slug: string, signal?: AbortSignal): Promise<CategoryDetail> {
  return (await api.get<CategoryDetail>(`/categories/${encodeURIComponent(slug)}`, { signal }))
    .data;
}

export async function getCollections(
  options: { featured: boolean },
  signal?: AbortSignal,
): Promise<CollectionSummary[]> {
  const params = options.featured ? { featured: 'true' } : undefined;
  return (await api.get<CollectionSummary[]>('/collections', { params, signal })).data;
}

export async function getCollection(slug: string, signal?: AbortSignal): Promise<CollectionDetail> {
  return (await api.get<CollectionDetail>(`/collections/${encodeURIComponent(slug)}`, { signal }))
    .data;
}

export async function getBrands(signal?: AbortSignal): Promise<BrandSummary[]> {
  return (await api.get<BrandSummary[]>('/brands', { signal })).data;
}
