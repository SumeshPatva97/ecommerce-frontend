import type { ProductCardDto } from '@/features/products';
import { api } from '@/lib/apiClient';

import { MAX_RECENTLY_VIEWED, type GuestView } from '../guestViews';
import type { RecentlyViewedProduct } from '../types';

/** The customer's last viewed products, newest first; the API keeps and sends at most 20. */
export async function getRecentlyViewed(signal?: AbortSignal): Promise<RecentlyViewedProduct[]> {
  return (await api.get<RecentlyViewedProduct[]>('/me/recently-viewed', { signal })).data;
}

/** Answers 404 for a product that is not (or no longer) visible in the catalogue. */
export async function recordView(productId: string): Promise<void> {
  await api.post<{ recorded: true }>('/me/recently-viewed', { productId });
}

/** Guest views into the account; per product the API keeps the newer of the two times. */
export async function mergeViews(views: readonly GuestView[]): Promise<RecentlyViewedProduct[]> {
  const items = views
    .slice(0, MAX_RECENTLY_VIEWED)
    .map(({ productId, viewedAt }) => ({ productId, viewedAt }));
  return (await api.post<RecentlyViewedProduct[]>('/me/recently-viewed/merge', { items })).data;
}

/**
 * What to show for a guest's views: `GET /products?ids=` answers with the cards of the products
 * that are still visible, in the order of the ids (ecommerce-api `catalog.service.ts`, R-13).
 */
export async function getProductsByIds(
  ids: readonly string[],
  signal?: AbortSignal,
): Promise<ProductCardDto[]> {
  const params = { ids: ids.join(','), limit: MAX_RECENTLY_VIEWED };
  return (await api.get<ProductCardDto[]>('/products', { params, signal })).data;
}
