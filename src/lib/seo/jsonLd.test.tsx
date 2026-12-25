import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { JsonLd } from '@/components/ui/JsonLd';
import { env } from '@/config/env';
import type { ProductDetail } from '@/features/products';

import { simpleProduct, variableProduct } from '../../../tests/msw/fixtures';
import {
  absoluteUrl,
  breadcrumbJsonLd,
  faqPageJsonLd,
  organizationJsonLd,
  productBreadcrumbSteps,
  productJsonLd,
  serializeJsonLd,
  webSiteJsonLd,
  type JsonLdNode,
} from './jsonLd';

const site = env.siteUrl;
/** What a search engine reads: the node after serialising and parsing it again. */
const read = (node: JsonLdNode | null): Record<string, unknown> =>
  JSON.parse(serializeJsonLd(node ?? {})) as Record<string, unknown>;

const image = (id: string, url: string): ProductDetail['images'][number] => ({
  id,
  variantId: null,
  publicId: `products/${id}`,
  url,
  thumbUrl: `${url}?thumb`,
  zoomUrl: `${url}?zoom`,
  altText: null,
  sortOrder: 0,
});

const reviewed: ProductDetail = {
  ...simpleProduct,
  images: [
    image('i-1', 'https://img.test/jhumkas-1.jpg'),
    image('i-2', 'https://img.test/jhumkas-2.jpg'),
  ],
  rating: { average: '4.60', count: 38, distribution: { '1': 0, '2': 1, '3': 2, '4': 8, '5': 27 } },
};

describe('absoluteUrl', () => {
  it('puts a path on the site’s public address', () => {
    expect(absoluteUrl('/')).toBe(`${site}/`);
    expect(absoluteUrl('/p/kundan-pearl-jhumkas')).toBe(`${site}/p/kundan-pearl-jhumkas`);
    expect(site).toMatch(/^https?:\/\/[^/]+$/);
  });
});

describe('serializeJsonLd', () => {
  it('writes <, > and & as JSON escapes, so no text can close the script element', () => {
    const text = serializeJsonLd({
      name: '</script><script>alert(1)</script>',
      note: '<!-- & -->',
    });

    expect(text).not.toMatch(/[<>&]/);
    expect(text).toContain('\\u003c/script\\u003e');
    // Still the same data for whoever parses it.
    expect(JSON.parse(text)).toEqual({
      name: '</script><script>alert(1)</script>',
      note: '<!-- & -->',
    });
  });

  it('leaves out what has no value', () => {
    expect(serializeJsonLd({ a: 'x', b: undefined, c: { d: undefined } })).toBe('{"a":"x","c":{}}');
  });
});

describe('<JsonLd>', () => {
  it('renders one JSON-LD script whose text cannot break out of it', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const hostile: ProductDetail = {
      ...simpleProduct,
      name: 'Jhumkas</script><script>window.hacked = true</script>',
      shortDescription: '<img src=x onerror="window.hacked = true"> & more',
    };
    const { container } = render(<JsonLd data={productJsonLd(hostile)} />);

    const scripts = container.querySelectorAll('script');
    expect(scripts).toHaveLength(1);
    const script = scripts[0]!;
    expect(script).toHaveAttribute('type', 'application/ld+json');
    expect(script.innerHTML).not.toContain('<');
    expect(container.innerHTML.match(/<\/script>/g)).toHaveLength(1);
    expect(container.querySelector('img')).toBeNull();
    expect((window as { hacked?: boolean }).hacked).toBeUndefined();
    // The data itself is unchanged.
    const data = JSON.parse(script.textContent ?? '') as { name: string; description: string };
    expect(data.name).toBe(hostile.name);
    expect(data.description).toBe(hostile.shortDescription);
    expect(errors).not.toHaveBeenCalled();
  });

  it('renders nothing without data', () => {
    const { container } = render(
      <>
        <JsonLd data={null} />
        <JsonLd data={undefined} />
      </>,
    );
    expect(container).toBeEmptyDOMElement();
  });
});

describe('organizationJsonLd', () => {
  it('names the store and its address, and nothing the settings do not carry', () => {
    expect(
      read(
        organizationJsonLd({ store: { name: 'Demo Jewels', supportEmail: '', supportPhone: '' } }),
      ),
    ).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Organization',
      '@id': `${site}/#organization`,
      name: 'Demo Jewels',
      url: `${site}/`,
    });
  });

  it('adds the customer service contact the settings give', () => {
    const node = read(
      organizationJsonLd({
        store: { name: ' Demo Jewels ', supportEmail: 'care@example.com', supportPhone: '' },
      }),
    );
    expect(node.name).toBe('Demo Jewels');
    expect(node.contactPoint).toEqual([
      { '@type': 'ContactPoint', contactType: 'customer service', email: 'care@example.com' },
    ]);

    expect(
      read(
        organizationJsonLd({
          store: {
            name: 'Demo Jewels',
            supportEmail: 'care@example.com',
            supportPhone: '+919876543210',
          },
        }),
      ).contactPoint,
    ).toEqual([
      {
        '@type': 'ContactPoint',
        contactType: 'customer service',
        telephone: '+919876543210',
        email: 'care@example.com',
      },
    ]);
  });

  it('is nothing while the store has no name', () => {
    expect(organizationJsonLd(undefined)).toBeNull();
    expect(organizationJsonLd({})).toBeNull();
    expect(organizationJsonLd({ store: { name: '   ' } })).toBeNull();
  });
});

describe('webSiteJsonLd', () => {
  it('describes the site and where its search lives', () => {
    expect(read(webSiteJsonLd({ store: { name: 'Demo Jewels' } }))).toEqual({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${site}/#website`,
      url: `${site}/`,
      name: 'Demo Jewels',
      inLanguage: 'en-IN',
      publisher: { '@id': `${site}/#organization` },
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${site}/search?q={search_term_string}`,
        },
        'query-input': 'required name=search_term_string',
      },
    });
  });

  it('does not point at an organisation that is not described', () => {
    const node = read(webSiteJsonLd(undefined));
    expect(node).not.toHaveProperty('name');
    expect(node).not.toHaveProperty('publisher');
    expect(node.url).toBe(`${site}/`);
  });
});

describe('breadcrumbJsonLd', () => {
  it('lists the trail of a product page; the page itself has no link', () => {
    expect(read(breadcrumbJsonLd(productBreadcrumbSteps(simpleProduct)))).toEqual({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${site}/` },
        { '@type': 'ListItem', position: 2, name: 'Earrings', item: `${site}/c/earrings` },
        { '@type': 'ListItem', position: 3, name: 'Jhumkas', item: `${site}/c/jhumkas` },
        { '@type': 'ListItem', position: 4, name: 'Kundan Pearl Jhumkas' },
      ],
    });
  });

  it('is nothing without steps', () => {
    expect(breadcrumbJsonLd([])).toBeNull();
  });
});

describe('productJsonLd', () => {
  it('describes a simple product with the price and stock state the page shows', () => {
    expect(read(productJsonLd(simpleProduct, { storeName: 'Demo Jewels' }))).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Product',
      '@id': `${site}/p/kundan-pearl-jhumkas#product`,
      name: 'Kundan Pearl Jhumkas',
      url: `${site}/p/kundan-pearl-jhumkas`,
      sku: 'DEMO-JHU-001',
      description: 'Kundan jhumkas with pearl drops. Demo product.',
      category: 'Earrings > Jhumkas',
      brand: { '@type': 'Brand', name: 'Aabha Demo' },
      offers: {
        '@type': 'Offer',
        url: `${site}/p/kundan-pearl-jhumkas`,
        priceCurrency: 'INR',
        // The price the customer pays, exactly as the API sent it.
        price: '2249.00',
        availability: 'https://schema.org/InStock',
        seller: { '@type': 'Organization', '@id': `${site}/#organization`, name: 'Demo Jewels' },
      },
    });
  });

  it('claims no rating, review, image or seller the data does not have', () => {
    const node = read(productJsonLd(simpleProduct));
    expect(node).not.toHaveProperty('aggregateRating');
    expect(node).not.toHaveProperty('review');
    expect(node).not.toHaveProperty('image');
    expect(node.offers).not.toHaveProperty('seller');

    // Reviews are passed, but the product counts none: they are not stated.
    const withStrayReviews = read(
      productJsonLd(simpleProduct, {
        reviews: [
          {
            rating: 5,
            body: 'Lovely.',
            authorName: 'Ananya R.',
            createdAt: '2026-10-28T08:00:00.000Z',
          },
        ],
      }),
    );
    expect(withStrayReviews).not.toHaveProperty('aggregateRating');
    expect(withStrayReviews).not.toHaveProperty('review');
  });

  it('adds the rating once there is at least one review, and at most five reviews', () => {
    const review = (n: number) => ({
      rating: 5,
      title: n === 1 ? 'Festive favourite' : null,
      body: n === 2 ? null : `Review ${n}`,
      authorName: 'Ananya R.',
      createdAt: '2026-10-28T23:30:00.000Z',
    });
    const node = read(
      productJsonLd(reviewed, { reviews: [1, 2, 3, 4, 5, 6, 7].map((n) => review(n)) }),
    );

    expect(node.image).toEqual([
      'https://img.test/jhumkas-1.jpg',
      'https://img.test/jhumkas-2.jpg',
    ]);
    expect(node.aggregateRating).toEqual({
      '@type': 'AggregateRating',
      ratingValue: '4.60',
      reviewCount: 38,
      bestRating: '5',
      worstRating: '1',
    });
    const reviews = node.review as Record<string, unknown>[];
    expect(reviews).toHaveLength(5);
    expect(reviews[0]).toEqual({
      '@type': 'Review',
      author: { '@type': 'Person', name: 'Ananya R.' },
      datePublished: '2026-10-28',
      reviewRating: { '@type': 'Rating', ratingValue: '5', bestRating: '5' },
      name: 'Festive favourite',
      reviewBody: 'Review 1',
    });
    // A rating without text is a review without a body, not an empty one.
    expect(reviews[1]).not.toHaveProperty('reviewBody');
    expect(reviews[1]).not.toHaveProperty('name');
  });

  it('says out of stock only when the API does; low stock is stock', () => {
    const withStatus = (status: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK'): unknown => {
      const variant = {
        ...simpleProduct.variants[0]!,
        availability: { status, maxPurchasable: 0 },
      };
      const node = read(productJsonLd({ ...simpleProduct, variants: [variant] }));
      return (node.offers as { availability: string }).availability;
    };
    expect(withStatus('IN_STOCK')).toBe('https://schema.org/InStock');
    expect(withStatus('LOW_STOCK')).toBe('https://schema.org/InStock');
    expect(withStatus('OUT_OF_STOCK')).toBe('https://schema.org/OutOfStock');
  });

  it('gives the price range of a product with several variants, from the API’s own prices', () => {
    const node = read(productJsonLd(variableProduct, { storeName: 'Demo Jewels' }));

    expect(node.url).toBe(`${site}/p/meenakari-ring`);
    // The variant the API selects by default, whatever ?variant= is on screen.
    expect(node.sku).toBe('RING-GLD-S');
    expect(node.offers).toEqual({
      '@type': 'AggregateOffer',
      url: `${site}/p/meenakari-ring`,
      priceCurrency: 'INR',
      lowPrice: '2249.00',
      highPrice: '2649.00',
      offerCount: 3,
      availability: 'https://schema.org/InStock',
      seller: { '@type': 'Organization', '@id': `${site}/#organization`, name: 'Demo Jewels' },
    });
  });

  it('marks a product with several variants as out of stock only when every variant is', () => {
    const soldOut: ProductDetail = {
      ...variableProduct,
      variants: variableProduct.variants.map((variant) => ({
        ...variant,
        availability: { status: 'OUT_OF_STOCK', maxPurchasable: 0 },
      })),
    };
    expect((read(productJsonLd(soldOut)).offers as { availability: string }).availability).toBe(
      'https://schema.org/OutOfStock',
    );
  });

  it('names the store as the brand of a product without one, and no brand when neither is known', () => {
    const unbranded: ProductDetail = { ...simpleProduct, brand: null };
    expect(read(productJsonLd(unbranded, { storeName: 'Demo Jewels' })).brand).toEqual({
      '@type': 'Brand',
      name: 'Demo Jewels',
    });
    expect(read(productJsonLd(unbranded))).not.toHaveProperty('brand');
  });

  it('falls back to the long description, and states no offer without a variant', () => {
    const bare: ProductDetail = {
      ...simpleProduct,
      shortDescription: '  ',
      breadcrumb: [],
      variants: [],
      selectedVariantId: null,
    };
    const node = read(productJsonLd(bare));
    expect(node.description).toBe('Hand-set stones.\nLight to wear.');
    expect(node).not.toHaveProperty('offers');
    expect(node).not.toHaveProperty('sku');
    expect(node).not.toHaveProperty('category');
  });
});

describe('faqPageJsonLd', () => {
  it('lists the questions the page shows with their answers as plain text', () => {
    expect(
      read(
        faqPageJsonLd([
          { question: 'How long does delivery take?', answer: 'Three to six working days.' },
          { question: '  Can I pay on delivery? ', answer: 'Where the courier offers it.' },
        ]),
      ),
    ).toEqual({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'How long does delivery take?',
          acceptedAnswer: { '@type': 'Answer', text: 'Three to six working days.' },
        },
        {
          '@type': 'Question',
          name: 'Can I pay on delivery?',
          acceptedAnswer: { '@type': 'Answer', text: 'Where the courier offers it.' },
        },
      ],
    });
  });

  it('leaves out a question without an answer, and is nothing without questions', () => {
    const node = faqPageJsonLd([
      { question: 'Asked', answer: ' ' },
      { question: 'Answered', answer: 'Yes.' },
    ]);
    expect((read(node).mainEntity as unknown[]).length).toBe(1);
    expect(faqPageJsonLd([])).toBeNull();
    expect(faqPageJsonLd([{ question: ' ', answer: 'Orphan answer' }])).toBeNull();
  });
});
