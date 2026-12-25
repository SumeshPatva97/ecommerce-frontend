import { env } from '@/config/env';
import type { PublicSettings } from '@/features/cms';
import type { ProductDetail, ProductVariant } from '@/features/products';
import { toPaise } from '@/lib/money';

/**
 * Structured data for search engines (SEO_RENDERING_STRATEGY.md §8, FRONTEND_STRUCTURE.md
 * §18.5). Every builder is a pure function of the data the visible page is rendered from, and
 * states nothing that data does not say: no rating without reviews, no logo or social profiles
 * the settings do not carry, no price the API did not send.
 */
export type JsonLdValue =
  string | number | boolean | null | JsonLdValue[] | { [key: string]: JsonLdValue | undefined };
export type JsonLdNode = { [key: string]: JsonLdValue | undefined };

const CONTEXT = 'https://schema.org';

/** `/p/x` → `https://www.example.com/p/x`, on the site's public address. */
export const absoluteUrl = (path: string): string => `${env.siteUrl}${path}`;
/** The storefront's own address of a product page; the `?variant=` form is never canonical. */
export const productPath = (slug: string): string => `/p/${slug}`;
const organizationId = (): string => absoluteUrl('/#organization');

/**
 * The text of a `<script type="application/ld+json">`. `<`, `>` and `&` are written as JSON
 * escapes, so no product text can close the script element or open a comment in it.
 */
export function serializeJsonLd(data: JsonLdNode): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

const text = (value: string | null | undefined): string | undefined => {
  const trimmed = value?.trim();
  return trimmed === undefined || trimmed === '' ? undefined : trimmed;
};

/** Home page. Null until the settings name the store: an organisation without a name says nothing. */
export function organizationJsonLd(settings: PublicSettings | undefined): JsonLdNode | null {
  const name = text(settings?.store?.name);
  if (name === undefined) return null;
  const telephone = text(settings?.store?.supportPhone);
  const email = text(settings?.store?.supportEmail);
  return {
    '@context': CONTEXT,
    '@type': 'Organization',
    '@id': organizationId(),
    name,
    url: absoluteUrl('/'),
    ...(telephone === undefined && email === undefined
      ? {}
      : {
          contactPoint: [
            { '@type': 'ContactPoint', contactType: 'customer service', telephone, email },
          ],
        }),
  };
}

/** Home page: the site and where its search lives (`/search?q=`). */
export function webSiteJsonLd(settings: PublicSettings | undefined): JsonLdNode {
  const name = text(settings?.store?.name);
  return {
    '@context': CONTEXT,
    '@type': 'WebSite',
    '@id': absoluteUrl('/#website'),
    url: absoluteUrl('/'),
    name,
    inLanguage: 'en-IN',
    // Refers to the Organization node, which exists only once the store has a name.
    publisher: name === undefined ? undefined : { '@id': organizationId() },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${absoluteUrl('/search')}?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

/** One step of a breadcrumb trail; the last one (the page itself) has no `path`. */
export type BreadcrumbStep = { name: string; path?: string };

export function breadcrumbJsonLd(steps: readonly BreadcrumbStep[]): JsonLdNode | null {
  if (steps.length === 0) return null;
  return {
    '@context': CONTEXT,
    '@type': 'BreadcrumbList',
    itemListElement: steps.map((step, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: step.name,
      item: step.path === undefined ? undefined : absoluteUrl(step.path),
    })),
  };
}

/** The trail the product page shows: Home, the category path, the product. */
export function productBreadcrumbSteps(
  product: Pick<ProductDetail, 'name' | 'breadcrumb'>,
): BreadcrumbStep[] {
  return [
    { name: 'Home', path: '/' },
    ...product.breadcrumb.map((crumb) => ({ name: crumb.name, path: `/c/${crumb.slug}` })),
    { name: product.name },
  ];
}

const IN_STOCK = 'https://schema.org/InStock';
const OUT_OF_STOCK = 'https://schema.org/OutOfStock';

/** A low stock is still stock; the API's status is the only source (no backorders, OQ-18). */
const availabilityOf = (variant: ProductVariant): string =>
  variant.availability.status === 'OUT_OF_STOCK' ? OUT_OF_STOCK : IN_STOCK;

/** A review as the product page lists it (`GET /products/:slug/reviews`). */
export type ReviewForJsonLd = {
  rating: number;
  title?: string | null;
  body: string | null;
  authorName: string;
  createdAt: string;
};

export type ProductJsonLdOptions = {
  /** The store's name from the public settings: named as the seller, and as the brand of a
   *  product that has no brand of its own (SEO_RENDERING_STRATEGY.md §8.4). */
  storeName?: string | null;
  /** Approved reviews that are on the page; at most five are used. */
  reviews?: readonly ReviewForJsonLd[];
};

/**
 * The offer block. One variant: an `Offer` with the price the customer pays. Several variants:
 * an `AggregateOffer` with the lowest and highest of those prices — picked from what the API
 * sent, never calculated (FRONTEND_STRUCTURE.md §18.5).
 */
function offersOf(
  product: ProductDetail,
  url: string,
  seller: JsonLdNode | undefined,
): JsonLdNode | undefined {
  const priced = product.variants
    .map((variant) => ({ variant, paise: toPaise(variant.effectivePrice) }))
    .filter((entry): entry is { variant: ProductVariant; paise: number } => entry.paise !== null)
    .sort((a, b) => a.paise - b.paise);
  const lowest = priced[0]?.variant;
  const highest = priced[priced.length - 1]?.variant;
  if (lowest === undefined || highest === undefined) return undefined;
  const common = { url, priceCurrency: 'INR', seller };
  if (priced.length === 1) {
    return {
      '@type': 'Offer',
      ...common,
      price: lowest.effectivePrice,
      availability: availabilityOf(lowest),
    };
  }
  return {
    '@type': 'AggregateOffer',
    ...common,
    lowPrice: lowest.effectivePrice,
    highPrice: highest.effectivePrice,
    offerCount: priced.length,
    availability: priced.some(({ variant }) => availabilityOf(variant) === IN_STOCK)
      ? IN_STOCK
      : OUT_OF_STOCK,
  };
}

/**
 * Product page. Describes the canonical page (`/p/:slug`), so the SKU is the one of the variant
 * the API selects by default, whatever `?variant=` the visitor is looking at.
 */
export function productJsonLd(
  product: ProductDetail,
  options: ProductJsonLdOptions = {},
): JsonLdNode {
  const url = absoluteUrl(productPath(product.slug));
  const storeName = text(options.storeName);
  const brandName = text(product.brand?.name) ?? storeName;
  const seller: JsonLdNode | undefined =
    storeName === undefined
      ? undefined
      : { '@type': 'Organization', '@id': organizationId(), name: storeName };
  const variant =
    product.variants.find((candidate) => candidate.id === product.selectedVariantId) ??
    product.variants.find((candidate) => candidate.isDefault) ??
    product.variants[0];
  const images = product.images.map((image) => image.url);
  const hasReviews = product.rating.count > 0;
  const reviews = hasReviews ? (options.reviews ?? []).slice(0, 5) : [];

  return {
    '@context': CONTEXT,
    '@type': 'Product',
    '@id': `${url}#product`,
    name: product.name,
    url,
    sku: variant?.sku,
    image: images.length === 0 ? undefined : images,
    description: text(product.shortDescription) ?? text(product.description),
    category:
      product.breadcrumb.length === 0
        ? undefined
        : product.breadcrumb.map((crumb) => crumb.name).join(' > '),
    brand: brandName === undefined ? undefined : { '@type': 'Brand', name: brandName },
    offers: offersOf(product, url, seller),
    // Only real reviews make a rating (SEO_RENDERING_STRATEGY.md §8.4).
    aggregateRating: hasReviews
      ? {
          '@type': 'AggregateRating',
          ratingValue: product.rating.average,
          reviewCount: product.rating.count,
          bestRating: '5',
          worstRating: '1',
        }
      : undefined,
    review:
      reviews.length === 0
        ? undefined
        : reviews.map((review) => ({
            '@type': 'Review',
            author: { '@type': 'Person', name: review.authorName },
            datePublished: review.createdAt.slice(0, 10),
            reviewRating: {
              '@type': 'Rating',
              ratingValue: String(review.rating),
              bestRating: '5',
            },
            name: text(review.title),
            reviewBody: text(review.body),
          })),
  };
}

/** A question of an FAQ page and its answer, as plain text. */
export type FaqEntry = { question: string; answer: string };

/**
 * FAQ page (CUSTOMER_WEBSITE_LAYOUT §19). The questions and answers are the ones the page shows
 * in its accordions, as plain text; null when the page has none.
 */
export function faqPageJsonLd(entries: readonly FaqEntry[]): JsonLdNode | null {
  const answered = entries.filter(
    (entry) => text(entry.question) !== undefined && text(entry.answer) !== undefined,
  );
  if (answered.length === 0) return null;
  return {
    '@context': CONTEXT,
    '@type': 'FAQPage',
    mainEntity: answered.map((entry) => ({
      '@type': 'Question',
      name: text(entry.question),
      acceptedAnswer: { '@type': 'Answer', text: text(entry.answer) },
    })),
  };
}
