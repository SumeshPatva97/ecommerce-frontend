import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { COMPARE_KEY, compareStore } from '@/features/compare';

import { moreProducts, pearlStuds, pearlStudsLarge } from '../msw/content';
import { renderApp } from '../renderApp';
import { requests } from '../msw/server';

const earrings = { slug: 'earrings', name: 'Earrings' };
const JHUMKAS = 'kundan-pearl-jhumkas';
const STUDS = 'classic-pearl-studs';
const STUDS_LARGE = 'classic-pearl-studs-large';

/** What an earlier visit left in the browser. */
const remember = (...slugs: string[]): void => {
  window.localStorage.setItem(
    COMPARE_KEY,
    JSON.stringify(slugs.map((slug) => ({ slug, category: earrings }))),
  );
};
const stored = (): unknown => JSON.parse(window.localStorage.getItem(COMPARE_KEY) ?? 'null');
const tray = (count: number) => screen.findByRole('region', { name: `Compare (${count} of 4)` });
const queryTray = () => screen.queryByRole('region', { name: /^Compare \(/ });

const withThumbnail = {
  ...pearlStuds,
  images: [
    {
      id: 'img-studs',
      variantId: null,
      publicId: 'products/studs',
      url: 'https://res.cloudinary.com/demo/image/upload/studs.jpg',
      thumbUrl: 'https://res.cloudinary.com/demo/image/upload/t_thumb/studs.jpg',
      zoomUrl: 'https://res.cloudinary.com/demo/image/upload/t_zoom/studs.jpg',
      altText: 'Studs',
      sortOrder: 0,
    },
  ],
};

afterEach(() => {
  compareStore.resetCache();
});

describe('compare tray', () => {
  it('is not there while the compare list is empty', async () => {
    renderApp('/c/earrings');
    await screen.findByRole('heading', { level: 1, name: 'Earrings' });
    expect(queryTray()).not.toBeInTheDocument();
    expect(requests.filter((r) => /^\/products\/[a-z0-9-]+$/.test(r))).toEqual([]);
  });

  it('shows each piece with its picture and name, and "Compare now" from two pieces on', async () => {
    moreProducts([withThumbnail, pearlStudsLarge]);
    remember(JHUMKAS, STUDS);
    renderApp('/c/earrings');

    const region = await tray(2);
    // Outside the page's main region: it belongs to the frame, not to the listing.
    expect(within(screen.getByRole('main')).queryByRole('region', { name: /^Compare/ })).toBeNull();
    const list = within(region).getByRole('list', { name: 'Pieces in your compare list' });
    // The two products are separate requests: wait for both, in whatever order they arrive.
    await within(list).findByRole('link', { name: 'Kundan Pearl Jhumkas' });
    await within(list).findByRole('link', { name: 'Classic Pearl Studs' });
    expect(within(list).getByRole('link', { name: 'Kundan Pearl Jhumkas' })).toHaveAttribute(
      'href',
      `/p/${JHUMKAS}`,
    );
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(region.querySelector('img')).toHaveAttribute(
      'src',
      'https://res.cloudinary.com/demo/image/upload/t_thumb/studs.jpg',
    );
    expect(within(region).getByRole('link', { name: 'Compare now' })).toHaveAttribute(
      'href',
      '/compare',
    );
    expect(within(region).getByRole('button', { name: 'Clear all' })).toBeInTheDocument();
  });

  it('offers the list, not "Compare now", while it holds a single piece', async () => {
    remember(JHUMKAS);
    renderApp('/c/earrings');
    const region = await tray(1);
    expect(within(region).queryByRole('link', { name: 'Compare now' })).not.toBeInTheDocument();
    expect(within(region).getByRole('link', { name: 'View list' })).toHaveAttribute(
      'href',
      '/compare',
    );
    expect(within(region).getByText(/Add another piece on its product page/)).toBeInTheDocument();
  });

  it('takes one piece off and moves the focus to what is left', async () => {
    moreProducts();
    remember(JHUMKAS, STUDS, STUDS_LARGE);
    const { user } = renderApp('/c/earrings');
    const region = await tray(3);

    await user.click(
      await within(region).findByRole('button', {
        name: 'Remove Classic Pearl Studs from compare',
      }),
    );
    const after = await tray(2);
    expect(within(after).getByRole('heading', { name: 'Compare (2 of 4)' })).toHaveFocus();
    expect(within(after).queryByRole('link', { name: 'Classic Pearl Studs' })).toBeNull();
    expect(stored()).toEqual([
      { slug: JHUMKAS, category: earrings },
      { slug: STUDS_LARGE, category: earrings },
    ]);
    // The header entry follows.
    expect(screen.getByRole('link', { name: 'Compare, 2 items' })).toBeInTheDocument();
  });

  it('goes away when the last piece is taken off, leaving the focus on the page', async () => {
    remember(JHUMKAS);
    const { user } = renderApp('/c/earrings');
    const region = await tray(1);
    await user.click(
      await within(region).findByRole('button', {
        name: 'Remove Kundan Pearl Jhumkas from compare',
      }),
    );
    expect(queryTray()).not.toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveFocus();
    expect(window.localStorage.getItem(COMPARE_KEY)).toBeNull();
  });

  it('empties the whole list with "Clear all"', async () => {
    moreProducts();
    remember(JHUMKAS, STUDS);
    const { user } = renderApp('/c/earrings');
    await user.click(within(await tray(2)).getByRole('button', { name: 'Clear all' }));
    expect(queryTray()).not.toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveFocus();
    expect(window.localStorage.getItem(COMPARE_KEY)).toBeNull();
  });

  it('opens the compare page, where it is not shown itself', async () => {
    moreProducts();
    remember(JHUMKAS, STUDS);
    const { user, location } = renderApp('/c/earrings');
    await user.click(within(await tray(2)).getByRole('link', { name: 'Compare now' }));
    // The compare page is a lazy route: under a full parallel run it can take over a second,
    // and the address changes only once the page has loaded.
    await waitFor(() => expect(location()).toBe('/compare'), { timeout: 5000 });
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Compare (2 of 4)' }, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(queryTray()).not.toBeInTheDocument();
  });

  it('appears when a piece is added on its product page, without asking for it again', async () => {
    const { user } = renderApp(`/p/${JHUMKAS}`);
    await user.click(await screen.findByRole('button', { name: 'Add to compare' }));

    const region = await tray(1);
    expect(within(region).getByRole('link', { name: 'Kundan Pearl Jhumkas' })).toBeInTheDocument();
    // The tray reads the product page's own answer from the cache.
    expect(requests.filter((r) => r === `/products/${JHUMKAS}`)).toHaveLength(1);

    // Removed in the tray, the product page's button follows.
    await user.click(
      within(region).getByRole('button', { name: 'Remove Kundan Pearl Jhumkas from compare' }),
    );
    expect(screen.getByRole('button', { name: 'Add to compare' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('keeps a piece the shop no longer has, so that it can be taken off', async () => {
    remember(JHUMKAS, 'retired-piece');
    const { user } = renderApp('/c/earrings');
    const region = await tray(2);
    expect(await within(region).findByText('No longer available')).toBeInTheDocument();

    await user.click(
      within(region).getByRole('button', { name: 'Remove retired-piece from compare' }),
    );
    await waitFor(() => expect(stored()).toEqual([{ slug: JHUMKAS, category: earrings }]));
    expect(await tray(1)).toBeInTheDocument();
  });
});
