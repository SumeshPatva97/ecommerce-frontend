import { api } from '@/lib/apiClient';

import type { Banner, BannerPlacement, PublicSettings } from '../types';

export async function getPublicSettings(signal?: AbortSignal): Promise<PublicSettings> {
  return (await api.get<PublicSettings>('/settings/public', { signal })).data;
}

export async function getBanners(
  placement: BannerPlacement,
  signal?: AbortSignal,
): Promise<Banner[]> {
  return (await api.get<Banner[]>('/banners', { params: { placement }, signal })).data;
}
