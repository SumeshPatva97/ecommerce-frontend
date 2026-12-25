import { describe, expect, it } from 'vitest';

import { env } from '@/config/env';

import { openGraphTags, shareImage } from './openGraph';

const site = env.siteUrl;
const pad = 'f_jpg,q_auto,w_1200,h_630,c_pad,b_rgb:FBF8F2';

describe('shareImage', () => {
  it('turns a Cloudinary delivery address into the padded 1200×630 JPEG', () => {
    expect(
      shareImage('https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_1000/products/a-1'),
    ).toEqual({
      url: `https://res.cloudinary.com/demo/image/upload/${pad}/products/a-1`,
      sized: true,
    });
    // Without a transformation of its own, and with a version.
    expect(shareImage('https://res.cloudinary.com/demo/image/upload/v17/products/a-1')?.url).toBe(
      `https://res.cloudinary.com/demo/image/upload/${pad}/v17/products/a-1`,
    );
  });

  it('keeps another https address as it is and puts a site path on the site address', () => {
    expect(shareImage('https://img.test/a.jpg')).toEqual({
      url: 'https://img.test/a.jpg',
      sized: false,
    });
    expect(shareImage('/share.jpg')).toEqual({ url: `${site}/share.jpg`, sized: false });
  });

  it('is no image for nothing, a relative path, a protocol-relative or a script address', () => {
    for (const raw of [
      null,
      undefined,
      '',
      '  ',
      'a.jpg',
      '//evil.test/a.jpg',
      'javascript:alert(1)',
    ]) {
      expect(shareImage(raw)).toBeNull();
    }
  });
});

describe('openGraphTags', () => {
  it('describes a product page, with a large Twitter card for its image', () => {
    expect(
      openGraphTags({
        type: 'product',
        title: ' Kundan Pearl Jhumkas ',
        description: 'Kundan jhumkas with pearl drops.',
        path: '/p/kundan-pearl-jhumkas',
        image: 'https://img.test/a.jpg',
        siteName: 'Demo Jewels',
      }).map((tag) => [tag.attribute, tag.key, tag.content]),
    ).toEqual([
      ['property', 'og:type', 'product'],
      ['property', 'og:title', 'Kundan Pearl Jhumkas'],
      ['property', 'og:description', 'Kundan jhumkas with pearl drops.'],
      ['property', 'og:url', `${site}/p/kundan-pearl-jhumkas`],
      ['property', 'og:site_name', 'Demo Jewels'],
      ['property', 'og:locale', 'en_IN'],
      ['property', 'og:image', 'https://img.test/a.jpg'],
      ['name', 'twitter:card', 'summary_large_image'],
    ]);
  });

  it('is a website by default and leaves out what the page does not have', () => {
    expect(
      openGraphTags({ title: 'About us', description: '  ', path: '/pages/about-us', image: null }),
    ).toEqual([
      { attribute: 'property', key: 'og:type', content: 'website' },
      { attribute: 'property', key: 'og:title', content: 'About us' },
      { attribute: 'property', key: 'og:url', content: `${site}/pages/about-us` },
      { attribute: 'property', key: 'og:locale', content: 'en_IN' },
    ]);
  });

  it('never has two tags with the same key', () => {
    const keys = openGraphTags({
      title: 'x',
      description: 'y',
      path: '/',
      image: 'https://res.cloudinary.com/demo/image/upload/f_auto/x',
      siteName: 'z',
    }).map((tag) => tag.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
