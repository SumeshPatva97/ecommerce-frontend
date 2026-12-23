import { useQuery } from '@tanstack/react-query';

import { qk, STALE } from '@/lib/apiClient';

import type { BannerPlacement } from '../types';
import { getBanners, getPublicSettings } from './cmsApi';

export function usePublicSettings() {
  return useQuery({
    queryKey: qk.settings(),
    queryFn: ({ signal }) => getPublicSettings(signal),
    staleTime: STALE.catalog,
  });
}

export function useBanners(placement: BannerPlacement) {
  return useQuery({
    queryKey: qk.banners(placement),
    queryFn: ({ signal }) => getBanners(placement, signal),
    staleTime: STALE.catalog,
  });
}
