import type { Money } from '@/types/api';

/** `GET /settings/public`. Every group is optional: the API sends what is configured. */
export type PublicSettings = {
  catalog?: { pageSizeDefault?: number };
  checkout?: { codEnabled?: boolean; guestCheckoutEnabled?: boolean; maxQtyPerLine?: number };
  shipping?: { freeShippingThreshold?: Money | null };
  store?: { name?: string; supportEmail?: string; supportPhone?: string };
  tax?: { pricesIncludeTax?: boolean };
};

/**
 * Every placement the API knows (ecommerce-api `prisma/schema.prisma`, enum `BannerPlacement`;
 * PROJECT_CONTEXT R-22). `HOME_HERO` is the home carousel, `HOME_MID` the home promotional banner,
 * `HOME_PROMO_STRIP` an optional thin strip, `CATEGORY_TOP` the banner of one category's page.
 */
export const BANNER_PLACEMENTS = [
  'HOME_HERO',
  'ANNOUNCEMENT',
  'HOME_PROMO_STRIP',
  'HOME_MID',
  'CATEGORY_TOP',
  'MEGA_MENU',
  'CART',
] as const;
export type BannerPlacement = (typeof BANNER_PLACEMENTS)[number];

/**
 * `GET /banners?placement=` (ecommerce-api `cms.service.ts`, `toPublicBanner`). The API answers
 * only active banners inside their schedule; the answer carries no schedule or status to check.
 */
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

/**
 * `GET /cms/pages/:slug` — only published pages are answered (ecommerce-api `cms.service.ts`,
 * `publicPage`). `bodyHtml` was sanitised by the API when the page was saved.
 */
export type CmsPage = {
  slug: string;
  title: string;
  /** Free text set in the admin panel, capitals and underscores: "GENERIC", "POLICY", … */
  pageType: string;
  bodyHtml: string;
  seo: { title: string | null; description: string | null };
  updatedAt: string;
};

/**
 * Whether a page is the FAQ: the page type `FAQ`, or the slug `faq` the layout expects
 * (CUSTOMER_WEBSITE_LAYOUT §19) while its type is still the default `GENERIC`.
 */
export const isFaqPage = (page: Pick<CmsPage, 'slug' | 'pageType'>): boolean =>
  page.pageType === 'FAQ' || page.slug === 'faq';
