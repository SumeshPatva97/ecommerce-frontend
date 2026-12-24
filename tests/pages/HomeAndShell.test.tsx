import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { envelope } from '../msw/fixtures';
import { API, http, HttpResponse, requests, server } from '../msw/server';
import { renderApp } from '../renderApp';

describe('home page and shell', () => {
  it('shows the store name, the free-shipping message, categories, collections and new arrivals', async () => {
    renderApp('/');

    expect(await screen.findByRole('link', { name: 'Demo Jewels home' })).toHaveAttribute(
      'href',
      '/',
    );
    expect(await screen.findByText('Free shipping on orders above ₹999')).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Shop by Category' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Featured Collections' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Festive Picks/ })).toHaveAttribute(
      'href',
      '/collections/festive-picks',
    );

    const arrivals = await screen.findByRole('list', { name: 'New arrivals' });
    expect(
      within(arrivals).getByRole('heading', { name: 'Kundan Pearl Jhumkas' }),
    ).toBeInTheDocument();

    expect(requests).toContain('/banners?placement=HOME_HERO');
    expect(requests).toContain('/collections?featured=true');
    expect(requests).toContain('/products?limit=8&sort=newest');
    await waitFor(() => expect(document.title).toBe('Demo Jewels — fashion jewellery'));
  });

  it('shows the published hero banner instead of the default', async () => {
    server.use(
      http.get(`${API}/banners`, () =>
        HttpResponse.json(
          envelope([
            {
              id: 'bn-1',
              placement: 'HOME_HERO',
              title: 'The Bridal Edit',
              subtitle: null,
              image: {
                desktopUrl: 'https://img.test/hero.jpg',
                mobileUrl: null,
                altText: 'Bridal set on a model',
              },
              ctaLabel: null,
              ctaHref: '/collections/festive-picks',
              sortOrder: 0,
            },
          ]),
        ),
      ),
    );
    renderApp('/');
    const image = await screen.findByRole('img', { name: 'Bridal set on a model' });
    expect(image).toHaveAttribute('src', 'https://img.test/hero.jpg');
    expect(image.closest('a')).toHaveAttribute('href', '/collections/festive-picks');
    expect(screen.queryByText('Jewellery for every celebration')).not.toBeInTheDocument();
  });

  it('builds the navigation from the category tree, with sub-categories', async () => {
    renderApp('/');
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'Earrings' })).toHaveAttribute(
      'href',
      '/c/earrings',
    );
    expect(within(nav).getByRole('link', { name: 'Jhumkas' })).toHaveAttribute(
      'href',
      '/c/jhumkas',
    );
    expect(within(nav).getByRole('link', { name: 'View all earrings' })).toHaveAttribute(
      'href',
      '/c/earrings',
    );
    expect(within(nav).getByRole('link', { name: 'Necklaces' })).toHaveAttribute(
      'href',
      '/c/necklaces',
    );
  });

  it('says nothing about free shipping when the setting is absent', async () => {
    server.use(
      http.get(`${API}/settings/public`, () =>
        HttpResponse.json(
          envelope({ store: { name: 'Demo Jewels' }, shipping: { freeShippingThreshold: null } }),
        ),
      ),
    );
    renderApp('/');
    await screen.findByRole('link', { name: 'Demo Jewels home' });
    expect(screen.queryByText(/Free shipping/)).not.toBeInTheDocument();
  });

  it('searches from the header: two characters at least, then /search?q=', async () => {
    const { user, location } = renderApp('/');
    // The field is a combobox since it offers suggestions; the form around it is the search landmark.
    const boxes = await screen.findAllByRole('combobox', { name: 'Search jewellery' });
    const box = boxes[0]!;
    expect(box.closest('form')).toHaveAttribute('role', 'search');

    await user.type(box, 'j{Enter}');
    expect(location()).toBe('/');

    await user.type(box, 'humka{Enter}');
    await waitFor(() => expect(location()).toBe('/search?q=jhumka'));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Results for “jhumka”' }),
    ).toBeInTheDocument();
    await waitFor(() => expect(requests).toContain('/products?q=jhumka'));
    // A search offers "Relevance" as an order; a category listing does not.
    expect(await screen.findByRole('option', { name: 'Relevance' })).toBeInTheDocument();
  });

  it('asks for a search term instead of calling the API with a short one', async () => {
    renderApp('/search?q=j');
    expect(
      await screen.findByRole('heading', { name: 'What are you looking for?' }),
    ).toBeInTheDocument();
    expect(requests.some((r) => r.startsWith('/products'))).toBe(false);
  });

  it('lists a collection, scoped to it, without a collection filter group', async () => {
    renderApp('/collections/festive-picks');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Festive Picks' }),
    ).toBeInTheDocument();
    await screen.findByRole('heading', { name: 'Kundan Pearl Jhumkas' });
    expect(requests).toContain('/products?collection=festive-picks');
    await screen.findByRole('checkbox', { name: /Aabha Demo/ });
    expect(screen.queryByRole('checkbox', { name: /Festive Picks/ })).not.toBeInTheDocument();
  });

  it('answers an unknown URL with the 404 page and links back', async () => {
    renderApp('/no-such-page');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Page not found' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/');
  });
});
