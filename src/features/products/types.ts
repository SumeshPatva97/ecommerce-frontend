import type { SortKey } from '@/lib/urlState';
import type { Money, PageMeta } from '@/types/api';

export type NamedRef = { id: string; name: string; slug: string };
export type CardImage = { url: string; altText: string | null };

/** One product card — `GET /products`, `GET /products/:slug/related` (API_DOCUMENTATION §3.3). */
export type ProductCardDto = {
  id: string;
  slug: string;
  name: string;
  productType: 'SIMPLE' | 'VARIABLE';
  brand: NamedRef | null;
  category: NamedRef | null;
  primaryImage: CardImage | null;
  hoverImage: CardImage | null;
  /** Effective prices: the selling price minus the best promotion in force (FR-PRM-004). */
  price: {
    min: Money | null;
    max: Money | null;
    mrpMin: Money | null;
    mrpMax: Money | null;
    hasRange: boolean;
    discountPercentMax: number;
    promotionLabel: string | null;
  };
  availability: { inStock: boolean; lowStock: boolean };
  badges: string[];
  rating: { average: string; count: number };
  swatches: { attribute: string; value: string; label: string; hex: string | null }[];
  defaultVariantId: string | null;
};

export type ListingMeta = PageMeta & { sort?: SortKey };

export type FacetValue = { slug: string; name: string; count: number; selected?: boolean };

/** `GET /products/facets`. */
export type Facets = {
  categories: FacetValue[];
  brands: FacetValue[];
  collections: FacetValue[];
  attributes: {
    slug: string;
    name: string;
    displayType: string;
    values: { slug: string; label: string; hex?: string; count: number; selected: boolean }[];
  }[];
  price: {
    min: Money | null;
    max: Money | null;
    buckets: { from: Money; to: Money | null; count: number }[];
  };
  availability: { inStock: number; all: number };
};

export type ProductImage = {
  id: string;
  variantId: string | null;
  publicId: string;
  url: string;
  thumbUrl: string;
  zoomUrl: string;
  altText: string | null;
  sortOrder: number;
};

export type AvailabilityStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';

export type ProductVariant = {
  id: string;
  sku: string;
  name: string;
  /** Axis slug → value slug. Empty for a SIMPLE product. */
  options: Record<string, string>;
  mrp: Money;
  sellingPrice: Money;
  effectivePrice: Money;
  discountPercent: number;
  promotion: { id: string; label: string } | null;
  /** The exact stock is never sent: a status and the most one order line may hold. */
  availability: { status: AvailabilityStatus; maxPurchasable: number };
  isDefault: boolean;
  imageIds: string[];
};

export type AttributeAxis = {
  attributeId: string;
  slug: string;
  name: string;
  displayType: string;
  values: { valueId: string; slug: string; label: string; hex?: string }[];
};

/** `GET /products/:slug`. */
export type ProductDetail = {
  id: string;
  slug: string;
  name: string;
  productType: 'SIMPLE' | 'VARIABLE';
  shortDescription: string | null;
  description: string | null;
  careInstructions: string | null;
  brand: NamedRef | null;
  category: NamedRef | null;
  breadcrumb: { name: string; slug: string }[];
  collections: { name: string; slug: string }[];
  specifications: { attribute: string; value: string }[];
  attributeAxes: AttributeAxis[];
  variants: ProductVariant[];
  unavailableCombinations: Record<string, string>[];
  images: ProductImage[];
  selectedVariantId: string | null;
  rating: { average: string; count: number; distribution: Record<string, number> };
  pricesIncludeTax: boolean;
  legal: {
    countryOfOrigin: string | null;
    manufacturerName: string | null;
    manufacturerAddress: string | null;
    importerName: string | null;
    importerAddress: string | null;
  };
  seo: { title: string | null; description: string | null; canonicalPath: string };
  sizeGuideBlockKey: string | null;
};

/** `GET /products/:slug/reviews`. */
export type Review = {
  id: string;
  rating: number;
  title: string | null;
  body: string | null;
  authorName: string;
  isVerifiedPurchase: boolean;
  variantName: string | null;
  createdAt: string;
};

export type ReviewsMeta = PageMeta & {
  summary: { average: string; count: number; distribution: Record<string, number> };
};

/** What the page fixes for a listing; the visitor cannot remove it with a filter. */
export type ListingScope = { category?: string; collection?: string; brand?: string };
