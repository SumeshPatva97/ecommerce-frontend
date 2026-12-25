/**
 * CMS pages, brands and extra products for the content tests. The shapes follow ecommerce-api:
 * `cms.service.ts` (`publicPage`), `brands.mapper.ts` (`toPublicBrand`, with the controller's
 * `meta.totalItems`) and the product detail of `catalog.service.ts` (`mapDetail`).
 */
import type { BrandSummary } from '@/features/catalog';
import type { CmsPage } from '@/features/cms';
import type { ProductDetail } from '@/features/products';

import { envelope, errorEnvelope, simpleProduct, VARIANT_2 } from './fixtures';
import { API, http, HttpResponse, requests, server } from './server';

const seen = (request: Request): void => {
  const url = new URL(request.url);
  url.searchParams.sort();
  requests.push(`${url.pathname.replace(/^\/api\/v1/, '')}${url.search}`);
};

const notFound = (message: string) =>
  HttpResponse.json(errorEnvelope('NOT_FOUND', message), { status: 404 });

/** As the API stores it: its sanitiser has put `rel` on every link. */
export const shippingPolicy: CmsPage = {
  slug: 'shipping-policy',
  title: 'Shipping policy',
  pageType: 'POLICY',
  bodyHtml:
    '<h2>Delivery times</h2>' +
    '<p>Orders leave our studio within <strong>2 working days</strong>. Read the ' +
    '<a href="/pages/faq" rel="noopener noreferrer">FAQ</a> or ' +
    '<a href="https://courier.example/track" rel="noopener noreferrer">track a parcel</a>.</p>' +
    '<ul><li>Pan-India delivery</li><li>Free above ₹999</li></ul>',
  seo: { title: 'Shipping policy | Demo Jewels', description: 'How and when we ship.' },
  updatedAt: '2026-11-01T10:00:00.000Z',
};

export const aboutUs: CmsPage = {
  slug: 'about-us',
  title: 'About us',
  pageType: 'GENERIC',
  bodyHtml:
    '<h2>Our craft</h2><p>Made by hand.</p>' +
    '<h2>Our promise</h2><p>Quality checked.</p>' +
    '<h2>Our craft</h2><p>Twice, to prove the anchors differ.</p>' +
    '<table><thead><tr><th>Metal</th><th>Care</th></tr></thead>' +
    '<tbody><tr><td>Brass</td><td>Keep dry</td></tr></tbody></table>',
  seo: { title: null, description: null },
  updatedAt: '2026-10-01T10:00:00.000Z',
};

/**
 * The FAQ as an editor would write it with the API's allow-list: `h2` groups, an `h3` per
 * question and the answer after it (the convention of `features/cms/richText.ts`).
 */
export const faqPage: CmsPage = {
  slug: 'faq',
  title: 'Frequently asked questions',
  pageType: 'FAQ',
  bodyHtml:
    '<p>Answers to what our customers ask most.</p>' +
    '<h2>Orders</h2>' +
    '<h3>How do I track my order?</h3>' +
    '<p>Open <a href="/account/orders" rel="noopener noreferrer">your orders</a> and choose ' +
    '<strong>Track</strong>.</p>' +
    '<h3>Can I cancel an order?</h3><p>Yes, until it has been shipped.</p>' +
    '<h2>Delivery</h2>' +
    '<h3>Do you deliver across India?</h3><ul><li>Most pincodes</li><li>Check yours on a product page</li></ul>' +
    '<h2>Payments</h2><p>Online payment and cash on delivery.</p>',
  seo: { title: 'FAQ | Demo Jewels', description: 'Orders, delivery and payments.' },
  updatedAt: '2026-11-15T10:00:00.000Z',
};

/** What the API's sanitiser would never store; the storefront must still not act on any of it. */
export const hostilePage: CmsPage = {
  slug: 'faq',
  title: 'FAQ',
  pageType: 'GENERIC',
  bodyHtml:
    '<p onclick="window.hacked = true" style="position:fixed">Plain words</p>' +
    '<script>window.hacked = true</script>' +
    '<img src="https://evil.example/x.png" onerror="window.hacked = true" alt="Stranger">' +
    '<img src="https://res.cloudinary.com/demo/image/upload/care.jpg" alt="Care card">' +
    '<a href="javascript:window.hacked = true">Click me</a>' +
    '<a href="//evil.example/phish">Protocol relative</a>' +
    '<iframe src="https://evil.example"></iframe>' +
    '<form action="https://evil.example"><input name="card"></form>' +
    '<div><span>Kept text</span></div>',
  seo: { title: null, description: null },
  updatedAt: '2026-10-01T10:00:00.000Z',
};

/** Registers `GET /cms/pages/:slug`; a slug that is not listed is not published. */
export function cmsPages(pages: CmsPage[] = [shippingPolicy, aboutUs]) {
  server.use(
    http.get(`${API}/cms/pages/:slug`, ({ request, params }) => {
      seen(request);
      const page = pages.find((item) => item.slug === params.slug);
      return page === undefined ? notFound('Page not found.') : HttpResponse.json(envelope(page));
    }),
  );
}

export const demoBrands: BrandSummary[] = [
  { id: 'b-1', name: 'Aabha Demo', slug: 'aabha-demo', logo: null, productCount: 5 },
  {
    id: 'b-2',
    name: 'Meera Demo',
    slug: 'meera-demo',
    logo: { url: 'https://img.test/meera.png' },
    productCount: 5,
  },
];

/** Registers `GET /brands`: every active brand in one answer, no paging. */
export function brands(list: BrandSummary[] = demoBrands) {
  server.use(
    http.get(`${API}/brands`, ({ request }) => {
      seen(request);
      return HttpResponse.json(envelope(list, { totalItems: list.length }));
    }),
  );
}

const variant = simpleProduct.variants[0]!;

/** Same top-level category as the jhumkas (Earrings); differs in price, material, stock, rating. */
export const pearlStuds: ProductDetail = {
  ...simpleProduct,
  id: 'p-2',
  slug: 'classic-pearl-studs',
  name: 'Classic Pearl Studs',
  brand: { id: 'b-2', name: 'Meera Demo', slug: 'meera-demo' },
  category: { id: 'c-3', name: 'Studs', slug: 'studs' },
  breadcrumb: [
    { name: 'Earrings', slug: 'earrings' },
    { name: 'Studs', slug: 'studs' },
  ],
  specifications: [
    { attribute: 'Material', value: 'Alloy' },
    { attribute: 'Gemstone', value: 'Pearl' },
  ],
  variants: [
    {
      ...variant,
      id: VARIANT_2,
      sku: 'DEMO-STD-002',
      mrp: '799.00',
      sellingPrice: '799.00',
      effectivePrice: '799.00',
      discountPercent: 0,
      availability: { status: 'OUT_OF_STOCK', maxPurchasable: 0 },
    },
  ],
  selectedVariantId: VARIANT_2,
  rating: { average: '4.60', count: 23, distribution: { '1': 0, '2': 0, '3': 1, '4': 7, '5': 15 } },
  seo: {
    title: 'Classic Pearl Studs',
    description: null,
    canonicalPath: '/products/classic-pearl-studs',
  },
};

/** The pearl studs once more with another price: every other row of a comparison is the same. */
export const pearlStudsLarge: ProductDetail = {
  ...pearlStuds,
  id: 'p-4',
  slug: 'classic-pearl-studs-large',
  name: 'Classic Pearl Studs Large',
  variants: pearlStuds.variants.map((item) => ({
    ...item,
    id: '44444444-4444-4444-8444-444444444444',
    sku: 'DEMO-STD-004',
    mrp: '999.00',
    sellingPrice: '999.00',
    effectivePrice: '999.00',
  })),
  selectedVariantId: '44444444-4444-4444-8444-444444444444',
  seo: {
    title: 'Classic Pearl Studs Large',
    description: null,
    canonicalPath: '/products/classic-pearl-studs-large',
  },
};

/** A piece of another top-level category. */
export const templeNecklace: ProductDetail = {
  ...simpleProduct,
  id: 'p-5',
  slug: 'temple-necklace',
  name: 'Temple Necklace',
  category: { id: 'c-4', name: 'Necklaces', slug: 'necklaces' },
  breadcrumb: [{ name: 'Necklaces', slug: 'necklaces' }],
  seo: { title: 'Temple Necklace', description: null, canonicalPath: '/products/temple-necklace' },
};

/**
 * Adds product pages for the compare tests on top of the two of the default handlers. A slug
 * that is not listed here is left to the default handler (which knows two more, else 404).
 */
export function moreProducts(
  products: ProductDetail[] = [pearlStuds, pearlStudsLarge, templeNecklace],
) {
  server.use(
    http.get(`${API}/products/:slug`, ({ request, params }) => {
      const product = products.find((item) => item.slug === params.slug);
      if (product === undefined) return undefined;
      seen(request);
      return HttpResponse.json(envelope(product));
    }),
  );
}
