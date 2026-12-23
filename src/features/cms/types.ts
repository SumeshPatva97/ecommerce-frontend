import type { Money } from '@/types/api';

/** `GET /settings/public`. Every group is optional: the API sends what is configured. */
export type PublicSettings = {
  catalog?: { pageSizeDefault?: number };
  checkout?: { codEnabled?: boolean; guestCheckoutEnabled?: boolean; maxQtyPerLine?: number };
  shipping?: { freeShippingThreshold?: Money | null };
  store?: { name?: string; supportEmail?: string; supportPhone?: string };
  tax?: { pricesIncludeTax?: boolean };
};

export const BANNER_PLACEMENTS = ['HOME_HERO', 'ANNOUNCEMENT', 'HOME_MID', 'CATEGORY_TOP'] as const;
export type BannerPlacement = (typeof BANNER_PLACEMENTS)[number];

/** `GET /banners?placement=`. */
export type Banner = {
  id: string;
  placement: string;
  title: string | null;
  subtitle: string | null;
  image: { desktopUrl: string | null; mobileUrl: string | null; altText: string | null };
  ctaLabel: string | null;
  ctaHref: string | null;
  sortOrder: number;
};
