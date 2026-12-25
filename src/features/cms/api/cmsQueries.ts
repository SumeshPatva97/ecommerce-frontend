import { useQuery } from '@tanstack/react-query';

import { qk, STALE } from '@/lib/apiClient';

import { readHomeBlocks } from '../home';
import type { BannerPlacement } from '../types';
import { getBanners, getCmsHome, getCmsPage, getPublicSettings } from './cmsApi';

export function usePublicSettings() {
  return useQuery({
    queryKey: qk.settings(),
    queryFn: ({ signal }) => getPublicSettings(signal),
    staleTime: STALE.catalog,
  });
}

export function useBanners(
  placement: BannerPlacement,
  options: { categoryId?: string; enabled?: boolean } = {},
) {
  const { categoryId, enabled = true } = options;
  return useQuery({
    queryKey:
      categoryId === undefined ? qk.banners(placement) : [...qk.banners(placement), categoryId],
    queryFn: ({ signal }) => getBanners({ placement, categoryId }, signal),
    staleTime: STALE.catalog,
    enabled,
  });
}

export function useCmsPage(slug: string, enabled = true) {
  return useQuery({
    queryKey: ['cms', 'page', slug] as const,
    queryFn: ({ signal }) => getCmsPage(slug, signal),
    staleTime: STALE.catalog,
    enabled,
  });
}

/** The homepage blocks the storefront can show, in the admin's order (`home.ts`). */
export function useHomeBlocks() {
  return useQuery({
    queryKey: ['cms', 'home'] as const,
    queryFn: ({ signal }) => getCmsHome(signal),
    select: readHomeBlocks,
    staleTime: STALE.catalog,
  });
}
