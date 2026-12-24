import type { ProductDetail } from '@/features/products';
import { api } from '@/lib/apiClient';

/** `GET /products/:slug` — the same answer the product page shows. */
export async function getComparedProduct(
  slug: string,
  signal?: AbortSignal,
): Promise<ProductDetail> {
  return (await api.get<ProductDetail>(`/products/${encodeURIComponent(slug)}`, { signal })).data;
}
