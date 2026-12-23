import { api, isApiError } from '@/lib/apiClient';
import type { Cart } from '@/features/cart';

import type { WishlistItem } from '../types';

/** The API holds at most 200 saved products; one page of 100 is what the storefront shows. */
export async function getWishlist(signal?: AbortSignal): Promise<WishlistItem[]> {
  return (await api.get<WishlistItem[]>('/wishlist', { params: { limit: 100 }, signal })).data;
}

/** Saving a product that is already saved is a success for the visitor (409 → nothing to do). */
export async function addWishlistItem(productId: string): Promise<void> {
  try {
    await api.post('/wishlist/items', { productId });
  } catch (error) {
    if (isApiError(error) && error.code === 'DUPLICATE_RESOURCE') return;
    throw error;
  }
}

export async function removeWishlistItem(itemId: string): Promise<void> {
  await api.delete(`/wishlist/items/${itemId}`);
}

export async function moveWishlistItemToCart(itemId: string): Promise<Cart> {
  const result = await api.post<{ cart: Cart }>(`/wishlist/items/${itemId}/move-to-cart`, {
    quantity: 1,
  });
  return result.data.cart;
}
