import type { Money } from '@/types/api';

/** One saved product (ecommerce-api `wishlist.mapper.ts`). */
export type WishlistItem = {
  id: string;
  productId: string;
  productSlug: string;
  name: string;
  image: { url: string; altText: string | null } | null;
  /** Effective prices, as on a product card. */
  price: { min: Money | null; max: Money | null };
  availability: { inStock: boolean; lowStock: boolean; isAvailable: boolean };
  variantId: string | null;
  addedAt: string;
};
