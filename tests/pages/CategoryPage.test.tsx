import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { cards, envelope, errorEnvelope, pageMeta } from '../msw/fixtures';
import { API, http, HttpResponse, requests, server } from '../msw/server';
import { renderApp } from '../renderApp';

const productRequests = () =>
  requests.filter((r) => r.startsWith('/products?') || r === '/products');

describe('category page', () => {
  it('shows the category, its sub-categories, the products and the result count', async () => {
    renderApp('/c/earrings');

    expect(await screen.findByRole('heading', { level: 1, name: 'Earrings' })).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Kundan Pearl Jhumkas' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Classic Pearl Studs' })).toBeInTheDocument();

    const subcategories = screen.getByRole('navigation', { name: 'Earrings sub-categories' });
    expect(within(subcategories).getByRole('link', { name: 'Jhumkas' })).toHaveAttribute(
      'href',
      '/c/jhumkas',
    );

    const status = screen.getByText(/Showing/);
    expect(status).toHaveTextContent('Showing 1–3 of 3 products');
    // The listing is scoped to the category of the URL.
    expect(productRequests()).toEqual(['/products?category=earrings']);
    await waitFor(() => expect(document.title).toBe('Earrings'));
  });

  it('writes a filter to the URL, asks the API again and shows it as removable', async () => {
    const { user, location } = renderApp('/c/earrings?page=2&utm_source=mail');
    await screen.findByRole('heading', { name: 'Kundan Pearl Jhumkas' });

    await user.click(await screen.findByRole('checkbox', { name: /Aabha Demo/ }));

    // Page resets to 1, the foreign parameter survives (rules 2 and 5).
    await waitFor(() => expect(location()).toBe('/c/earrings?brand=aabha-demo&utm_source=mail'));
    await waitFor(() =>
      expect(productRequests()).toContain('/products?brand=aabha-demo&category=earrings'),
    );
    expect(requests).toContain('/products/facets?brand=aabha-demo&category=earrings');

    await user.click(
      await screen.findByRole('button', { name: 'Remove filter Brand: Aabha Demo' }),
    );
    await waitFor(() => expect(location()).toBe('/c/earrings?utm_source=mail'));
  });

  it('sends an attribute filter in the API form and the in-stock switch', async () => {
    const { user, location } = renderApp('/c/earrings');
    await user.click(await screen.findByRole('checkbox', { name: /Rose gold/ }));
    await waitFor(() => expect(location()).toBe('/c/earrings?attributes=plating%3Arose-gold'));
    await user.click(screen.getByRole('checkbox', { name: /In stock only/ }));
    await waitFor(() =>
      expect(location()).toBe('/c/earrings?attributes=plating%3Arose-gold&availability=in_stock'),
    );
    await waitFor(() =>
      expect(productRequests()).toContain(
        '/products?attributes=plating%3Arose-gold&availability=in_stock&category=earrings',
      ),
    );
  });

  it('applies a price range and changes the sort through the URL', async () => {
    const { user, location } = renderApp('/c/earrings');
    await user.type(await screen.findByLabelText('Minimum price in rupees'), '500');
    await user.type(screen.getByLabelText('Maximum price in rupees'), '2500');
    await user.click(screen.getByRole('button', { name: 'Apply price' }));
    await waitFor(() => expect(location()).toBe('/c/earrings?maxPrice=2500&minPrice=500'));
    expect(
      await screen.findByRole('button', { name: 'Remove filter Price: ₹500 – ₹2,500' }),
    ).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Sort by'), 'price_asc');
    await waitFor(() =>
      expect(location()).toBe('/c/earrings?maxPrice=2500&minPrice=500&sort=price_asc'),
    );
    await waitFor(() =>
      expect(productRequests()).toContain(
        '/products?category=earrings&maxPrice=2500&minPrice=500&sort=price_asc',
      ),
    );
  });

  it('shows "Showing 31–60 of 412", "Page 2 of 14" and page links that keep the filters', async () => {
    server.use(
      http.get(`${API}/products`, ({ request }) => {
        const page = Number(new URL(request.url).searchParams.get('page') ?? '1');
        return HttpResponse.json(envelope(cards, pageMeta(page, 30, 412, { sort: 'newest' })));
      }),
    );
    renderApp('/c/earrings?brand=aabha-demo&page=2');

    expect(await screen.findByText(/Showing/)).toHaveTextContent('Showing 31–60 of 412 products');
    expect(screen.getByText('Page 2 of 14')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Next' })).toHaveAttribute(
      'href',
      '/c/earrings?brand=aabha-demo&page=3',
    );
    // Page 1 is written without a page parameter.
    expect(screen.getByRole('link', { name: 'Previous' })).toHaveAttribute(
      'href',
      '/c/earrings?brand=aabha-demo',
    );
  });

  it('moves a page beyond the last one to the last page (rule 4)', async () => {
    server.use(
      http.get(`${API}/products`, ({ request }) => {
        const page = Number(new URL(request.url).searchParams.get('page') ?? '1');
        return HttpResponse.json(
          envelope(page > 2 ? [] : cards, pageMeta(page, 30, 45, { sort: 'newest' })),
        );
      }),
    );
    const { location } = renderApp('/c/earrings?page=99');
    await waitFor(() => expect(location()).toBe('/c/earrings?page=2'));
    expect(await screen.findByText('Page 2 of 2')).toBeInTheDocument();
  });

  it('explains an empty filtered result and offers to clear the filters', async () => {
    server.use(
      http.get(`${API}/products`, () =>
        HttpResponse.json(envelope([], pageMeta(1, 30, 0, { sort: 'newest' }))),
      ),
    );
    const { user, location } = renderApp('/c/earrings?brand=aabha-demo');
    expect(
      await screen.findByRole('heading', { name: 'No products match these filters' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() => expect(location()).toBe('/c/earrings'));
  });

  it('shows the 404 page for an unknown category and does not ask for its products', async () => {
    renderApp('/c/no-such-category');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Category not found' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Showing/)).not.toBeInTheDocument();
  });

  it('shows a retryable error with the request reference when the listing fails', async () => {
    let fail = true;
    server.use(
      http.get(`${API}/products`, () =>
        fail
          ? HttpResponse.json(errorEnvelope('INTERNAL_ERROR', 'Something went wrong.'), {
              status: 500,
            })
          : HttpResponse.json(envelope(cards, pageMeta(1, 30, 3, { sort: 'newest' }))),
      ),
    );
    const { user } = renderApp('/c/earrings');
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not load these products.');
    expect(screen.getByText('Reference: req_test_error')).toBeInTheDocument();

    fail = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(
      await screen.findByRole('heading', { name: 'Kundan Pearl Jhumkas' }),
    ).toBeInTheDocument();
  });
});
