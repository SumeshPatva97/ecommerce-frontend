import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { banner, homeBlocks, homeBlocksFail, placementBanners, section } from '../msw/homeBlocks';
import { requests } from '../msw/server';
import { renderApp } from '../renderApp';

/** The section headings of the page, top to bottom. */
const headings = (): string[] =>
  within(screen.getByRole('main'))
    .queryAllByRole('heading', { level: 2 })
    .map((heading) => heading.textContent ?? '');

const sectionOf = (name: string): HTMLElement => {
  const element = screen.getByRole('heading', { level: 2, name }).closest('section');
  if (element === null) throw new Error(`No section around “${name}”.`);
  return element;
};

/** Waits for the fixed layout every fallback shows. */
async function expectFallback() {
  expect(
    await screen.findByRole('heading', { level: 2, name: 'Shop by Category' }),
  ).toBeInTheDocument();
  expect(await screen.findByRole('list', { name: 'New arrivals' })).toBeInTheDocument();
  expect(
    await screen.findByRole('heading', { level: 2, name: 'Featured Collections' }),
  ).toBeInTheDocument();
}

describe('home page: admin-managed blocks (FR-SF-001)', () => {
  it('renders the blocks in the order the API gives', async () => {
    homeBlocks([
      section('RICH_TEXT', 'promise', { title: 'Our promise', html: '<p>Hand-finished.</p>' }),
      section('PRODUCT_RAIL', 'best', { title: 'Most loved now', source: 'BEST_SELLERS' }),
      section('CATEGORY_TILES', 'cats', { title: 'Pick a category' }),
      section('COLLECTION_TILES', 'cols', { title: 'Our collections' }),
    ]);
    renderApp('/');

    expect(await screen.findByRole('list', { name: 'Most loved now' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Our collections' })).toBeInTheDocument();
    await waitFor(() =>
      expect(headings()).toEqual([
        'Our promise',
        'Most loved now',
        'Pick a category',
        'Our collections',
      ]),
    );
    expect(requests).toContain('/cms/home');
    // The fixed layout is not shown alongside the blocks.
    expect(screen.queryByRole('list', { name: 'New arrivals' })).not.toBeInTheDocument();
    expect(screen.queryByText('Jewellery for every celebration')).not.toBeInTheDocument();
  });

  it('HERO_CAROUSEL shows the HOME_HERO banners, linked inside the site', async () => {
    homeBlocks([section('HERO_CAROUSEL', 'hero')]);
    placementBanners({
      HOME_HERO: [banner('HOME_HERO', 'hero-1', { ctaHref: '/collections/festive-picks' })],
    });
    renderApp('/');

    const image = await screen.findByRole('img', { name: 'Banner hero-1' });
    expect(image).toHaveAttribute('src', 'https://res.cloudinary.com/demo/image/upload/hero-1.jpg');
    expect(image.closest('a')).toHaveAttribute('href', '/collections/festive-picks');
    expect(screen.getByRole('region', { name: 'Featured' })).toContainElement(image);
  });

  it('HERO_CAROUSEL without a live banner shows the quiet default', async () => {
    homeBlocks([section('HERO_CAROUSEL', 'hero')]);
    renderApp('/');
    expect(await screen.findByText('Jewellery for every celebration')).toBeInTheDocument();
  });

  it('CATEGORY_TILES shows the chosen categories in the chosen order', async () => {
    homeBlocks([section('CATEGORY_TILES', 'cats', { categoryIds: ['c-4', 'missing', 'c-2'] })]);
    renderApp('/');

    await screen.findByRole('heading', { level: 2, name: 'Shop by Category' });
    const tiles = within(sectionOf('Shop by Category')).getAllByRole('link');
    expect(tiles.map((link) => link.getAttribute('href'))).toEqual(['/c/necklaces', '/c/jhumkas']);
  });

  it('CATEGORY_TILES without ids shows the menu categories', async () => {
    homeBlocks([section('CATEGORY_TILES', 'cats')]);
    renderApp('/');

    await screen.findByRole('heading', { level: 2, name: 'Shop by Category' });
    const tiles = within(sectionOf('Shop by Category')).getAllByRole('link');
    expect(tiles.map((link) => link.getAttribute('href'))).toEqual(['/c/earrings', '/c/necklaces']);
  });

  it('COLLECTION_TILES shows chosen collections from the whole list, else the featured ones', async () => {
    homeBlocks([section('COLLECTION_TILES', 'cols', { collectionIds: ['col-1'] })]);
    const first = renderApp('/');
    expect(await screen.findByRole('link', { name: /Festive Picks/ })).toHaveAttribute(
      'href',
      '/collections/festive-picks',
    );
    expect(requests).toContain('/collections');
    expect(requests).not.toContain('/collections?featured=true');
    first.unmount();

    homeBlocks([section('COLLECTION_TILES', 'cols')]);
    renderApp('/');
    expect(await screen.findByRole('link', { name: /Festive Picks/ })).toBeInTheDocument();
    expect(requests).toContain('/collections?featured=true');
  });

  it('PRODUCT_RAIL asks for its source and limit, with a “View all” link inside the site', async () => {
    homeBlocks([
      section('PRODUCT_RAIL', 'new', {
        source: 'new_arrivals',
        limit: 4,
        viewAllUrl: '/c/earrings',
      }),
      section('PRODUCT_RAIL', 'featured', {
        title: 'Editor’s picks',
        source: 'FEATURED',
        limit: 500,
        viewAllUrl: 'https://evil.example/all',
      }),
      section('PRODUCT_RAIL', 'manual', { title: 'Hand-picked', source: 'MANUAL' }),
    ]);
    renderApp('/');

    const arrivals = await screen.findByRole('list', { name: 'New arrivals' });
    expect(
      within(arrivals).getByRole('heading', { name: 'Kundan Pearl Jhumkas' }),
    ).toBeInTheDocument();
    expect(
      within(sectionOf('New Arrivals')).getByRole('link', { name: /View all/ }),
    ).toHaveAttribute('href', '/c/earrings');
    expect(await screen.findByRole('list', { name: 'Editor’s picks' })).toBeInTheDocument();
    // Not a path of this site: no link at all.
    expect(
      within(sectionOf('Editor’s picks')).queryByRole('link', { name: /View all/ }),
    ).not.toBeInTheDocument();
    // A manual rail needs products the listing cannot ask for yet: skipped.
    expect(screen.queryByRole('heading', { name: 'Hand-picked' })).not.toBeInTheDocument();
    expect(requests).toContain('/products?limit=4&sort=newest');
    expect(requests).toContain('/products?isFeatured=true&limit=24');
  });

  it('PROMO_BANNER shows the HOME_MID banners', async () => {
    homeBlocks([section('PROMO_BANNER', 'promo')]);
    placementBanners({
      HOME_MID: [banner('HOME_MID', 'sale', { ctaHref: '/search?q=sale' })],
    });
    renderApp('/');

    const region = await screen.findByRole('region', { name: 'Promotions' });
    const image = within(region).getByRole('img', { name: 'Banner sale' });
    expect(image.closest('a')).toHaveAttribute('href', '/search?q=sale');
    expect(requests).toContain('/banners?placement=HOME_MID');
  });

  it('RICH_TEXT is rebuilt from the allow-list, never inserted as HTML', async () => {
    homeBlocks([
      section('RICH_TEXT', 'story', {
        title: 'Our story',
        html:
          '<p>Made <strong>by hand</strong> in Jaipur.</p>' +
          '<script>window.hacked = true</script>' +
          '<a href="javascript:window.hacked = true">Click me</a>' +
          '<a href="/pages/about-us">About us</a>',
      }),
    ]);
    renderApp('/');

    await screen.findByRole('heading', { level: 2, name: 'Our story' });
    const story = sectionOf('Our story');
    expect(within(story).getByText('by hand').tagName).toBe('STRONG');
    expect(story.querySelector('script')).toBeNull();
    expect(within(story).queryByRole('link', { name: 'Click me' })).not.toBeInTheDocument();
    expect(within(story).getByText('Click me')).toBeInTheDocument();
    expect(within(story).getByRole('link', { name: 'About us' })).toHaveAttribute(
      'href',
      '/pages/about-us',
    );
    expect((window as { hacked?: boolean }).hacked).toBeUndefined();
  });

  it('skips unknown and not-yet-built block types, and keeps the rest', async () => {
    homeBlocks([
      section('TESTIMONIALS', 'reviews', { title: 'Loved by our customers' }),
      section('SOMETHING_NEW', 'future', { title: 'From the future' }),
      section('RICH_TEXT', 'empty', { title: 'Empty text', html: '<p> </p>' }),
      section('RICH_TEXT', 'note', { title: 'A note', html: '<p>Hello.</p>' }),
    ]);
    renderApp('/');

    expect(await screen.findByRole('heading', { level: 2, name: 'A note' })).toBeInTheDocument();
    expect(headings()).toEqual(['A note']);
    expect(screen.queryByText('Loved by our customers')).not.toBeInTheDocument();
    expect(screen.queryByText('From the future')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Shop by Category' })).not.toBeInTheDocument();
  });
});

describe('home page: fallback layout', () => {
  it('shows the fixed layout when the API has no blocks', async () => {
    homeBlocks([]);
    renderApp('/');
    await expectFallback();
    expect(requests).toContain('/cms/home');
  });

  it('shows the fixed layout when no block can be shown', async () => {
    homeBlocks([section('NEWSLETTER', 'news'), section('TRUST_BADGES', 'trust')]);
    renderApp('/');
    await expectFallback();
  });

  it('shows the fixed layout when the request fails', async () => {
    homeBlocksFail();
    renderApp('/');
    await expectFallback();
    expect(await screen.findByText('Jewellery for every celebration')).toBeInTheDocument();
  });
});

describe('banners per placement (FR-SF-003)', () => {
  it('fallback home: the promo strip on top and the HOME_MID banner between the rails', async () => {
    placementBanners({
      HOME_PROMO_STRIP: [banner('HOME_PROMO_STRIP', 'strip', { ctaHref: '/c/earrings' })],
      HOME_MID: [banner('HOME_MID', 'mid')],
    });
    renderApp('/');

    const strip = await screen.findByRole('region', { name: 'Offers' });
    expect(within(strip).getByRole('img', { name: 'Banner strip' }).closest('a')).toHaveAttribute(
      'href',
      '/c/earrings',
    );
    const promo = await screen.findByRole('region', { name: 'Promotions' });
    // A banner without a link is just the picture.
    expect(within(promo).getByRole('img', { name: 'Banner mid' }).closest('a')).toBeNull();

    const arrivals = await screen.findByRole('list', { name: 'New arrivals' });
    const order = arrivals.compareDocumentPosition(promo);
    expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(requests).toContain('/banners?placement=HOME_PROMO_STRIP');
    expect(requests).toContain('/banners?placement=HOME_MID');
  });

  it('shows no empty banner regions when nothing is live', async () => {
    renderApp('/');
    await expectFallback();
    expect(screen.queryByRole('region', { name: 'Offers' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Promotions' })).not.toBeInTheDocument();
  });

  it('keeps banner links safe: https stays a plain link, anything else is no link', async () => {
    placementBanners({
      HOME_MID: [
        banner('HOME_MID', 'outside', { ctaHref: 'https://shop.example/offers' }),
        banner('HOME_MID', 'script', { ctaHref: 'javascript:window.hacked = true' }),
        banner('HOME_MID', 'relative', { ctaHref: '//evil.example/x' }),
      ],
    });
    renderApp('/');

    const promo = await screen.findByRole('region', { name: 'Promotions' });
    expect(within(promo).getByRole('img', { name: 'Banner outside' }).closest('a')).toHaveAttribute(
      'href',
      'https://shop.example/offers',
    );
    expect(within(promo).getByRole('img', { name: 'Banner script' }).closest('a')).toBeNull();
    expect(within(promo).getByRole('img', { name: 'Banner relative' }).closest('a')).toBeNull();
  });

  it('falls back to the title for alt text and shows only banners of the asked placement', async () => {
    placementBanners({
      HOME_MID: [
        banner('HOME_MID', 'titled', {
          title: 'Festive sale',
          image: {
            desktopUrl: 'https://res.cloudinary.com/demo/image/upload/titled.jpg',
            mobileUrl: 'https://res.cloudinary.com/demo/image/upload/titled-m.jpg',
            altText: null,
          },
        }),
        banner('HOME_HERO', 'misfiled'),
      ],
    });
    renderApp('/');

    const promo = await screen.findByRole('region', { name: 'Promotions' });
    const image = within(promo).getByRole('img', { name: 'Festive sale' });
    expect(image.closest('picture')?.querySelector('source')).toHaveAttribute(
      'srcset',
      'https://res.cloudinary.com/demo/image/upload/titled-m.jpg',
    );
    expect(within(promo).queryByRole('img', { name: 'Banner misfiled' })).not.toBeInTheDocument();
  });

  it('category page: the CATEGORY_TOP banner of that category above the listing', async () => {
    placementBanners(
      {},
      {
        'c-1': [banner('CATEGORY_TOP', 'earrings-top', { ctaHref: '/c/jhumkas' })],
        'c-4': [banner('CATEGORY_TOP', 'necklaces-top')],
      },
    );
    renderApp('/c/earrings');

    const region = await screen.findByRole('region', { name: 'Earrings offers' });
    expect(
      within(region).getByRole('img', { name: 'Banner earrings-top' }).closest('a'),
    ).toHaveAttribute('href', '/c/jhumkas');
    expect(screen.queryByRole('img', { name: 'Banner necklaces-top' })).not.toBeInTheDocument();
    expect(requests).toContain('/banners?categoryId=c-1&placement=CATEGORY_TOP');
  });

  it('category page: no banner region when the category has none', async () => {
    renderApp('/c/earrings');
    expect(await screen.findByRole('heading', { level: 1, name: 'Earrings' })).toBeInTheDocument();
    await waitFor(() =>
      expect(requests).toContain('/banners?categoryId=c-1&placement=CATEGORY_TOP'),
    );
    expect(screen.queryByRole('region', { name: 'Earrings offers' })).not.toBeInTheDocument();
  });
});
