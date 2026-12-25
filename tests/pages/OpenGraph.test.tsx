import { act, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { env } from '@/config/env';

import { brands, cmsPages } from '../msw/content';
import { catalogueWithImages, shareUrl } from '../msw/seo';
import { renderApp } from '../renderApp';

const site = env.siteUrl;

/** Every Open Graph and Twitter tag in `<head>`, as "key=content", sorted. */
function previewTags(): string[] {
  return [...document.head.querySelectorAll('meta[property^="og:"], meta[name^="twitter:"]')]
    .map(
      (meta) =>
        `${meta.getAttribute('property') ?? meta.getAttribute('name')}=${meta.getAttribute('content')}`,
    )
    .sort();
}
/** The tags are compared as a set: their order in `<head>` depends on which answer came first. */
const expectTags = (expected: string[]): void =>
  expect(previewTags()).toEqual([...expected].sort());
const tag = (key: string): string | null =>
  document.head
    .querySelector(`meta[property="${key}"], meta[name="${key}"]`)
    ?.getAttribute('content') ?? null;
const count = (key: string): number =>
  document.head.querySelectorAll(`meta[property="${key}"], meta[name="${key}"]`).length;

describe('Open Graph tags', () => {
  it('home: a website preview of the store, at the canonical home address', async () => {
    renderApp('/');
    await waitFor(() => expect(tag('og:site_name')).toBe('Demo Jewels'));
    expectTags([
      'og:type=website',
      'og:title=Demo Jewels — fashion jewellery',
      `og:url=${site}/`,
      'og:site_name=Demo Jewels',
      'og:locale=en_IN',
    ]);
    // No image in the settings: no image tag and no large card.
    expect(tag('og:image')).toBeNull();
    expect(tag('twitter:card')).toBeNull();
    expect(document.head.querySelector('link[rel="canonical"]')).toHaveAttribute(
      'href',
      tag('og:url'),
    );
  });

  it('category: its SEO texts and its banner as a 1200×630 share image', async () => {
    catalogueWithImages();
    renderApp('/c/earrings');
    await waitFor(() => expect(tag('og:title')).toBe('Earrings for Women'));
    expectTags([
      'og:type=website',
      'og:title=Earrings for Women',
      'og:description=Studs, jhumkas and hoops.',
      `og:url=${site}/c/earrings`,
      'og:site_name=Demo Jewels',
      'og:locale=en_IN',
      `og:image=${shareUrl('categories/earrings-banner')}`,
      'og:image:width=1200',
      'og:image:height=630',
      'twitter:card=summary_large_image',
    ]);
  });

  it('category: a filtered page still points at the plain page, and is not indexed', async () => {
    renderApp('/c/earrings?brand=aabha-demo');
    await waitFor(() => expect(tag('og:url')).toBe(`${site}/c/earrings`));
    expect(tag('og:title')).toBe('Earrings');
    // The category has neither a description of its own for SEO nor an image.
    expect(tag('og:description')).toBe('Studs and jhumkas.');
    expect(tag('og:image')).toBeNull();
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex,follow',
    );
  });

  it('collection: its hero image, used as it is when it is not a Cloudinary image', async () => {
    catalogueWithImages();
    renderApp('/collections/festive-picks');
    await waitFor(() => expect(tag('og:title')).toBe('Festive Picks'));
    expect(tag('og:type')).toBe('website');
    expect(tag('og:description')).toBe('Pieces for the festive season.');
    expect(tag('og:url')).toBe(`${site}/collections/festive-picks`);
    expect(tag('og:image')).toBe('https://img.test/festive-hero.jpg');
    expect(tag('og:image:width')).toBeNull();
    expect(tag('twitter:card')).toBe('summary_large_image');
  });

  it('brand: its name and logo', async () => {
    brands();
    renderApp('/brands/meera-demo');
    await waitFor(() => expect(tag('og:title')).toBe('Meera Demo'));
    expect(tag('og:url')).toBe(`${site}/brands/meera-demo`);
    expect(tag('og:image')).toBe('https://img.test/meera.png');
    expect(tag('og:description')).toBeNull();
  });

  it('product: og:type product, the product name, its first image, and no price', async () => {
    catalogueWithImages();
    renderApp('/p/kundan-pearl-jhumkas?variant=DEMO-JHU-001');
    await waitFor(() => expect(tag('og:type')).toBe('product'));
    expectTags([
      'og:type=product',
      'og:title=Kundan Pearl Jhumkas',
      'og:description=Kundan jhumkas with pearl drops. Demo product.',
      // The canonical address: without the variant of the visited URL.
      `og:url=${site}/p/kundan-pearl-jhumkas`,
      'og:site_name=Demo Jewels',
      'og:locale=en_IN',
      `og:image=${shareUrl('products/kundan-pearl-jhumkas-1')}`,
      'og:image:width=1200',
      'og:image:height=630',
      'twitter:card=summary_large_image',
    ]);
    expect(previewTags().join('\n')).not.toMatch(/2,?249|₹|price/i);
  });

  it('CMS page: its SEO title and description', async () => {
    cmsPages();
    renderApp('/pages/shipping-policy');
    await waitFor(() => expect(tag('og:title')).toBe('Shipping policy | Demo Jewels'));
    expect(tag('og:type')).toBe('website');
    expect(tag('og:description')).toBe('How and when we ship.');
    expect(tag('og:url')).toBe(`${site}/pages/shipping-policy`);
    expect(tag('og:image')).toBeNull();
  });

  it('search: no preview tags (SEO_RENDERING_STRATEGY §7), and still not indexed', async () => {
    renderApp('/search?q=jhumka');
    expect(await screen.findByRole('heading', { level: 1, name: /Results for/ })).toBeVisible();
    await waitFor(() => expect(document.title).toBe('Search: jhumka'));
    expectTags([]);
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex,follow',
    );
  });

  it('follows client-side navigation with exactly one set of tags', async () => {
    catalogueWithImages();
    const { router } = renderApp('/c/earrings');
    await waitFor(() => expect(tag('og:title')).toBe('Earrings for Women'));

    await act(() => router.navigate('/p/kundan-pearl-jhumkas'));
    await waitFor(() => expect(tag('og:type')).toBe('product'));
    for (const key of [
      'og:type',
      'og:title',
      'og:url',
      'og:site_name',
      'og:image',
      'twitter:card',
    ]) {
      expect(count(key)).toBe(1);
    }
    expect(tag('og:title')).toBe('Kundan Pearl Jhumkas');
    expect(tag('og:url')).toBe(`${site}/p/kundan-pearl-jhumkas`);
    // The category had a description; the product's replaced it rather than adding a second.
    expect(count('og:description')).toBe(1);

    await act(() => router.navigate('/'));
    await waitFor(() => expect(tag('og:type')).toBe('website'));
    expect(tag('og:url')).toBe(`${site}/`);
    // The home page has no image and no description: the product's are gone, not left behind.
    expect(count('og:image')).toBe(0);
    expect(count('og:description')).toBe(0);
    expect(count('twitter:card')).toBe(0);
    expect(count('og:title')).toBe(1);

    await act(() => router.navigate('/search?q=jhumka'));
    await waitFor(() => expectTags([]));
  });
});
