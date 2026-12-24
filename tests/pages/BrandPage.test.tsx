import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { brands } from '../msw/content';
import { envelope, errorEnvelope, pageMeta } from '../msw/fixtures';
import { API, http, HttpResponse, requests, server } from '../msw/server';
import { renderApp } from '../renderApp';

const productRequests = () =>
  requests.filter((r) => r.startsWith('/products?') || r === '/products');
const facetRequests = () => requests.filter((r) => r.startsWith('/products/facets'));

describe('brand page', () => {
  it('shows the brand and its products, scoped to the brand of the URL', async () => {
    brands();
    renderApp('/brands/aabha-demo');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Aabha Demo' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Kundan Pearl Jhumkas' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Showing/)).toHaveTextContent('Showing 1–3 of 3 products');

    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(breadcrumb).getByText('Aabha Demo')).toHaveAttribute('aria-current', 'page');

    expect(requests).toContain('/brands');
    expect(productRequests()).toEqual(['/products?brand=aabha-demo']);
    await waitFor(() => expect(facetRequests()).toEqual(['/products/facets?brand=aabha-demo']));
    await waitFor(() => expect(document.title).toBe('Aabha Demo'));
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toMatch(
      /\/brands\/aabha-demo$/,
    );
  });

  it('shows the logo the API sends, as decoration beside the name', async () => {
    brands();
    renderApp('/brands/meera-demo');
    const heading = await screen.findByRole('heading', { level: 1, name: 'Meera Demo' });
    const logo = heading.closest('header')?.querySelector('img');
    expect(logo).toHaveAttribute('src', 'https://img.test/meera.png');
    expect(logo).toHaveAttribute('alt', '');
  });

  it('offers the other filters but not the brand, which the page fixes', async () => {
    brands();
    const { user, location } = renderApp('/brands/aabha-demo');
    await screen.findByRole('heading', { name: 'Kundan Pearl Jhumkas' });

    const category = await screen.findByRole('checkbox', { name: /Jhumkas/ });
    expect(screen.getByRole('checkbox', { name: /Festive Picks/ })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /Aabha Demo/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /Meera Demo/ })).not.toBeInTheDocument();

    await user.click(category);
    await waitFor(() => expect(location()).toBe('/brands/aabha-demo?category=jhumkas'));
    await waitFor(() =>
      expect(productRequests()).toContain('/products?brand=aabha-demo&category=jhumkas'),
    );
    expect(requests).toContain('/products/facets?brand=aabha-demo&category=jhumkas');
    expect(
      await screen.findByRole('button', { name: 'Remove filter Category: Jhumkas' }),
    ).toBeInTheDocument();
  });

  it('ignores a brand parameter in the URL: the listing stays with the brand of the page', async () => {
    brands();
    renderApp('/brands/aabha-demo?brand=meera-demo&sort=price_asc');
    await screen.findByRole('heading', { name: 'Kundan Pearl Jhumkas' });
    expect(productRequests()).toEqual(['/products?brand=aabha-demo&sort=price_asc']);
    expect(screen.queryByRole('button', { name: /Remove filter Brand/ })).not.toBeInTheDocument();
  });

  it('keeps the page number in the request and in the page links', async () => {
    brands();
    server.use(
      http.get(`${API}/products`, ({ request }) => {
        const url = new URL(request.url);
        url.searchParams.sort();
        requests.push(`/products${url.search}`);
        const page = Number(url.searchParams.get('page') ?? '1');
        return HttpResponse.json(envelope([], pageMeta(page, 30, 90, { sort: 'newest' })));
      }),
    );
    renderApp('/brands/aabha-demo?page=2');
    expect(await screen.findByText('Page 2 of 3')).toBeInTheDocument();
    expect(productRequests()).toEqual(['/products?brand=aabha-demo&page=2']);
    expect(screen.getByRole('link', { name: 'Next' })).toHaveAttribute(
      'href',
      '/brands/aabha-demo?page=3',
    );
  });

  it('shows the 404 page for a brand the API does not list, and asks for no products', async () => {
    brands();
    renderApp('/brands/no-such-brand');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Brand not found' }),
    ).toBeInTheDocument();
    expect(productRequests()).toEqual([]);
    expect(facetRequests()).toEqual([]);
  });

  it('shows a retryable error when the brands cannot be loaded', async () => {
    let fail = true;
    server.use(
      http.get(`${API}/brands`, () =>
        fail
          ? HttpResponse.json(errorEnvelope('INTERNAL_ERROR', 'Something went wrong.'), {
              status: 500,
            })
          : HttpResponse.json(
              envelope([
                { id: 'b-1', name: 'Aabha Demo', slug: 'aabha-demo', logo: null, productCount: 5 },
              ]),
            ),
      ),
    );
    const { user } = renderApp('/brands/aabha-demo');
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not load this brand.');
    expect(productRequests()).toEqual([]);

    fail = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Aabha Demo' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Kundan Pearl Jhumkas' }),
    ).toBeInTheDocument();
  });

  it('says so when the brand has no products', async () => {
    brands();
    server.use(
      http.get(`${API}/products`, () =>
        HttpResponse.json(envelope([], pageMeta(1, 30, 0, { sort: 'newest' }))),
      ),
    );
    renderApp('/brands/aabha-demo');
    expect(await screen.findByRole('heading', { name: 'Nothing here yet' })).toBeInTheDocument();
  });
});
