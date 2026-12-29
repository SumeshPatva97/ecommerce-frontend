import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { COMPARE_KEY, compareStore } from '@/features/compare';

import { moreProducts } from '../msw/content';
import { envelope, errorEnvelope, simpleProduct } from '../msw/fixtures';
import { API, http, HttpResponse, requests, server } from '../msw/server';
import { renderApp } from '../renderApp';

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
const productRequests = () => requests.filter((r) => r.startsWith('/products'));

/** The cells of the row with this name, left to right. */
const row = (table: HTMLElement, name: string): HTMLElement[] => {
  const header = within(table).getByRole('rowheader', { name });
  return within(header.closest('tr')!).getAllByRole('cell');
};

afterEach(() => {
  compareStore.resetCache();
});

describe('compare page', () => {
  it('explains itself while the list is empty and asks the API nothing', async () => {
    renderApp('/compare');
    expect(
      await screen.findByRole('heading', { name: 'Compare up to 4 pieces' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Use “Add to compare” on a product page/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse the collection' })).toHaveAttribute(
      'href',
      '/',
    );
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(productRequests()).toEqual([]);
    await waitFor(() => expect(document.title).toBe('Compare'));
  });

  it('puts the products side by side with what the API says about each', async () => {
    moreProducts();
    remember(JHUMKAS, STUDS);
    renderApp('/compare');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Compare (2 of 4)' }),
    ).toBeInTheDocument();
    const table = screen.getByRole('table', { name: 'Product comparison' });
    // The two products are separate requests: wait for both, in whatever order they arrive.
    await within(table).findByRole('link', { name: 'Kundan Pearl Jhumkas' });
    await within(table).findByRole('link', { name: 'Classic Pearl Studs' });

    const columns = within(table).getAllByRole('columnheader');
    expect(columns).toHaveLength(2);
    expect(within(columns[0]!).getByRole('link', { name: 'Kundan Pearl Jhumkas' })).toHaveAttribute(
      'href',
      `/p/${JHUMKAS}`,
    );
    expect(
      within(table)
        .getAllByRole('rowheader')
        .map((header) => header.textContent),
    ).toEqual(['Price', 'Rating', 'Brand', 'Material', 'Gemstone', 'Availability']);

    // Prices, MRP and discount exactly as sent.
    const [jhumkasPrice, studsPrice] = row(table, 'Price');
    expect(jhumkasPrice).toHaveTextContent('₹2,249');
    expect(jhumkasPrice).toHaveTextContent('₹2,499');
    expect(jhumkasPrice).toHaveTextContent('10% off');
    expect(studsPrice).toHaveTextContent('₹799');
    expect(studsPrice).not.toHaveTextContent('off');

    const [jhumkasRating, studsRating] = row(table, 'Rating');
    expect(jhumkasRating).toHaveTextContent('No reviews yet');
    expect(studsRating).toHaveTextContent('4.6');
    expect(studsRating).toHaveTextContent('23 reviews');

    const [jhumkasBrand, studsBrand] = row(table, 'Brand');
    expect(within(jhumkasBrand!).getByRole('link', { name: 'Aabha Demo' })).toHaveAttribute(
      'href',
      '/brands/aabha-demo',
    );
    expect(studsBrand).toHaveTextContent('Meera Demo');

    expect(row(table, 'Material').map((cell) => cell.textContent)).toEqual(['Brass', 'Alloy']);
    // An attribute only one of them has still gets a row; the other says so.
    const [jhumkasGemstone, studsGemstone] = row(table, 'Gemstone');
    expect(jhumkasGemstone).toHaveTextContent('Not specified');
    expect(studsGemstone).toHaveTextContent('Pearl');
    expect(row(table, 'Availability').map((cell) => cell.textContent)).toEqual([
      'In stock',
      'Sold out',
    ]);

    expect(
      within(table).getByRole('link', { name: 'View product: Classic Pearl Studs' }),
    ).toHaveAttribute('href', `/p/${STUDS}`);

    // One product-detail request per product, nothing else from the catalogue.
    expect(productRequests().sort()).toEqual([`/products/${STUDS}`, `/products/${JHUMKAS}`]);

    expect(screen.getByText(/You can add 2 more pieces/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse Earrings' })).toHaveAttribute(
      'href',
      '/c/earrings',
    );
  });

  it('shows the lowest price with "From" and the options when the variants differ', async () => {
    remember('meenakari-ring');
    renderApp('/compare');
    const table = await screen.findByRole('table', { name: 'Product comparison' });
    await within(table).findByRole('link', { name: 'Meenakari Ring' });

    const [price] = row(table, 'Price');
    expect(price).toHaveTextContent('From');
    expect(price).toHaveTextContent('₹2,249');
    expect(price).not.toHaveTextContent('₹2,649');
    expect(row(table, 'Colour')[0]).toHaveTextContent('Gold, Silver');
    expect(row(table, 'Size')[0]).toHaveTextContent('Small, Large');
    expect(row(table, 'Availability')[0]).toHaveTextContent('In stock');
  });

  it('removes one product and forgets it', async () => {
    moreProducts();
    remember(JHUMKAS, STUDS);
    const { user } = renderApp('/compare');

    await user.click(
      await screen.findByRole('button', { name: 'Remove Classic Pearl Studs from compare' }),
    );
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Compare (1 of 4)' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Classic Pearl Studs' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Kundan Pearl Jhumkas' })).toBeInTheDocument();
    expect(stored()).toEqual([{ slug: JHUMKAS, category: earrings }]);
    // The row only the removed product had goes with it.
    expect(screen.queryByRole('rowheader', { name: 'Gemstone' })).not.toBeInTheDocument();
  });

  it('clears the whole list', async () => {
    moreProducts();
    remember(JHUMKAS, STUDS);
    const { user } = renderApp('/compare');
    await user.click(await screen.findByRole('button', { name: 'Clear all' }));
    expect(
      await screen.findByRole('heading', { name: 'Compare up to 4 pieces' }),
    ).toBeInTheDocument();
    expect(window.localStorage.getItem(COMPARE_KEY)).toBeNull();
  });

  it('says that the list is full at four and offers no further piece', async () => {
    moreProducts();
    remember(JHUMKAS, STUDS, STUDS_LARGE, 'meenakari-ring');
    renderApp('/compare');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Compare (4 of 4)' }),
    ).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByRole('columnheader')).toHaveLength(4));
    await screen.findByRole('link', { name: 'Meenakari Ring' });
    expect(screen.queryByText(/You can add/)).not.toBeInTheDocument();
  });

  it('marks the rows that differ on request', async () => {
    moreProducts();
    remember(STUDS, STUDS_LARGE);
    const { user } = renderApp('/compare');
    const table = await screen.findByRole('table', { name: 'Product comparison' });
    await within(table).findByRole('link', { name: 'Classic Pearl Studs Large' });

    const price = within(table).getByRole('rowheader', { name: 'Price' });
    const material = within(table).getByRole('rowheader', { name: 'Material' });
    expect(price).not.toHaveClass('bg-gold-100');

    await user.click(screen.getByRole('checkbox', { name: 'Highlight differences' }));
    expect(price).toHaveClass('bg-gold-100');
    expect(material).not.toHaveClass('bg-gold-100');
  });

  it('keeps a piece the shop no longer has as a column that can only be removed', async () => {
    remember(JHUMKAS, 'retired-piece');
    const { user } = renderApp('/compare');

    expect(await screen.findByText('No longer available')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Kundan Pearl Jhumkas' })).toBeInTheDocument();
    const table = screen.getByRole('table', { name: 'Product comparison' });
    // The other product is still compared; the missing one has empty cells.
    const [known, missing] = row(table, 'Price');
    expect(known).toHaveTextContent('₹2,249');
    expect(missing).toBeEmptyDOMElement();

    await user.click(screen.getByRole('button', { name: 'Remove retired-piece from compare' }));
    await waitFor(() => expect(screen.queryByText('No longer available')).not.toBeInTheDocument());
    expect(stored()).toEqual([{ slug: JHUMKAS, category: earrings }]);
  });

  it('lets a product that could not be loaded be tried again', async () => {
    let fail = true;
    server.use(
      http.get(`${API}/products/${JHUMKAS}`, () =>
        fail
          ? HttpResponse.json(errorEnvelope('INTERNAL_ERROR', 'Something went wrong.'), {
              status: 500,
            })
          : HttpResponse.json(envelope(simpleProduct)),
      ),
    );
    remember(JHUMKAS);
    const { user } = renderApp('/compare');
    expect(await screen.findByText('Could not be loaded')).toBeInTheDocument();
    expect(screen.queryByRole('rowheader')).not.toBeInTheDocument();

    fail = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('link', { name: 'Kundan Pearl Jhumkas' })).toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: 'Price' })).toBeInTheDocument();
  });

  it('trusts nothing it finds in storage: only well-formed slugs are asked for, four at most', async () => {
    moreProducts();
    window.localStorage.setItem(
      COMPARE_KEY,
      JSON.stringify([
        { slug: '../../admin/users' },
        { slug: 'javascript:alert(1)' },
        { slug: JHUMKAS, category: earrings, price: '1.00', name: 'Free jhumkas' },
        'classic-pearl-studs',
        { slug: JHUMKAS },
        { slug: STUDS },
        { slug: STUDS_LARGE },
        { slug: 'meenakari-ring' },
        { slug: 'temple-necklace' },
      ]),
    );
    renderApp('/compare');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Compare (4 of 4)' }),
    ).toBeInTheDocument();
    await screen.findByRole('link', { name: 'Meenakari Ring' });
    await screen.findByRole('link', { name: 'Classic Pearl Studs Large' });
    expect(productRequests().sort()).toEqual(
      [JHUMKAS, STUDS, STUDS_LARGE, 'meenakari-ring'].map((slug) => `/products/${slug}`).sort(),
    );
    // Nothing but the slug is taken from storage: name and price are the API's.
    expect(screen.queryByText(/Free jhumkas/)).not.toBeInTheDocument();
    expect(screen.queryByText('₹1')).not.toBeInTheDocument();
  });

  it('shows a category name from storage as text, never as markup', async () => {
    window.localStorage.setItem(
      COMPARE_KEY,
      JSON.stringify([
        { slug: JHUMKAS, category: { slug: 'earrings', name: '<img src=x onerror=alert(1)>' } },
      ]),
    );
    renderApp('/compare');
    expect(
      await screen.findByRole('link', { name: 'Browse <img src=x onerror=alert(1)>' }),
    ).toHaveAttribute('href', '/c/earrings');
    expect(document.querySelector('img[src="x"]')).toBeNull();
  });

  it('treats storage that is not a list as an empty list', async () => {
    window.localStorage.setItem(COMPARE_KEY, '{"slug":"kundan-pearl-jhumkas"');
    renderApp('/compare');
    expect(
      await screen.findByRole('heading', { name: 'Compare up to 4 pieces' }),
    ).toBeInTheDocument();
    expect(productRequests()).toEqual([]);
  });
});
