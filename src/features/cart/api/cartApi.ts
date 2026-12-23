import { api } from '@/lib/apiClient';

import type { GuestLine } from '../guestCart';
import type { Cart, GuestCartProduct } from '../types';

export async function getCart(signal?: AbortSignal): Promise<Cart> {
  return (await api.get<Cart>('/cart', { signal })).data;
}

export async function addCartItem(variantId: string, quantity: number): Promise<Cart> {
  return (await api.post<Cart>('/cart/items', { variantId, quantity })).data;
}

export async function updateCartItem(itemId: string, quantity: number): Promise<Cart> {
  return (await api.patch<Cart>(`/cart/items/${itemId}`, { quantity })).data;
}

export async function removeCartItem(itemId: string): Promise<Cart> {
  return (await api.delete<Cart>(`/cart/items/${itemId}`)).data;
}

/** Guest lines into the server cart; the API decides the resulting quantities (R-04). */
export async function mergeCart(lines: readonly GuestLine[]): Promise<Cart> {
  const items = lines.map(({ variantId, quantity }) => ({ variantId, quantity }));
  return (await api.post<Cart>('/cart/merge', { items })).data;
}

export async function applyCoupon(code: string): Promise<Cart> {
  return (await api.post<Cart>('/cart/coupon', { code })).data;
}

export async function removeCoupon(): Promise<Cart> {
  return (await api.delete<Cart>('/cart/coupon')).data;
}

/** What to show for guest lines: the products that own these variants, with the variants. */
export async function getGuestCartProducts(
  variantIds: readonly string[],
  signal?: AbortSignal,
): Promise<GuestCartProduct[]> {
  const params = { variantIds: variantIds.join(','), limit: 50 };
  return (await api.get<GuestCartProduct[]>('/products', { params, signal })).data;
}
