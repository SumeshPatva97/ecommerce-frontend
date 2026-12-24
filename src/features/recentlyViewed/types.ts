import type { ProductCardDto } from '@/features/products';

/** One entry of `GET /me/recently-viewed`: a listing card plus the time of the last view. */
export type RecentlyViewedProduct = ProductCardDto & { viewedAt: string };
