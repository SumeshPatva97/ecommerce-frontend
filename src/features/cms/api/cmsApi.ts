import { api } from '@/lib/apiClient';

import type { CmsHome } from '../home';
import type { Banner, BannerPlacement, CmsPage, PublicSettings } from '../types';

export async function getPublicSettings(signal?: AbortSignal): Promise<PublicSettings> {
  return (await api.get<PublicSettings>('/settings/public', { signal })).data;
}

/**
 * Live banners of one placement, optionally of one category (`CATEGORY_TOP`). A banner the answer
 * files under another placement is not shown in this one.
 */
export async function getBanners(
  query: { placement: BannerPlacement; categoryId?: string },
  signal?: AbortSignal,
): Promise<Banner[]> {
  const banners = (
    await api.get<Banner[]>('/banners', {
      params: { placement: query.placement, categoryId: query.categoryId },
      signal,
    })
  ).data;
  return banners.filter((banner) => banner.placement === query.placement);
}

export async function getCmsPage(slug: string, signal?: AbortSignal): Promise<CmsPage> {
  return (await api.get<CmsPage>(`/cms/pages/${encodeURIComponent(slug)}`, { signal })).data;
}

/** `GET /cms/home`; the sections are read and checked by `readHomeBlocks`. */
export async function getCmsHome(signal?: AbortSignal): Promise<CmsHome> {
  return (await api.get<CmsHome>('/cms/home', { signal })).data;
}
