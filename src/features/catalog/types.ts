import type { ImageRef, Seo } from '@/types/api';

/** `GET /categories` — one node of the public tree. */
export type CategoryNode = {
  id: string;
  name: string;
  slug: string;
  image: ImageRef;
  showInMenu: boolean;
  productCount: number;
  children: CategoryNode[];
};

/** `GET /categories/:slug`. */
export type CategoryDetail = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image: ImageRef;
  bannerImage: ImageRef;
  seo: Seo;
  productCount: number;
  breadcrumb: { id: string; name: string; slug: string }[];
  children: { id: string; name: string; slug: string; image: ImageRef; productCount: number }[];
  sizeGuideBlockKey: string | null;
};

/** `GET /collections`. */
export type CollectionSummary = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  heroImage: ImageRef;
  isFeatured: boolean;
  productCount: number;
};

/** `GET /collections/:slug`. */
export type CollectionDetail = CollectionSummary & {
  seo: Seo;
  startsAt: string | null;
  endsAt: string | null;
};

/**
 * `GET /brands` — every active brand (ecommerce-api `brands.mapper.ts`, `toPublicBrand`). The
 * public API sends no description and no SEO texts for a brand, and has no single-brand endpoint.
 */
export type BrandSummary = {
  id: string;
  name: string;
  slug: string;
  logo: ImageRef;
  productCount: number;
};
