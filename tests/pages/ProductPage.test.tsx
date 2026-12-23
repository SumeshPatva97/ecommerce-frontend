import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { envelope } from '../msw/fixtures';
import { API, http, HttpResponse, requests, server } from '../msw/server';
import { renderApp } from '../renderApp';

describe('product page', () => {
  it('shows the product as the API describes it', async () => {
    renderApp('/p/kundan-pearl-jhumkas');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Kundan Pearl Jhumkas' }),
    ).toBeInTheDocument();
    const summary = screen.getByRole('region', { name: 'Product summary' });
    expect(within(summary).getByText('₹2,249')).toBeInTheDocument();
    expect(within(summary).getByText('₹2,499')).toBeInTheDocument();
    expect(within(summary).getByText('10% off')).toBeInTheDocument();
    expect(within(summary).getByText('Inclusive of all taxes')).toBeInTheDocument();
    expect(within(summary).getByText('DEMO-JHU-001')).toBeInTheDocument();
    expect(within(summary).getByText('In stock')).toBeInTheDocument();
    expect(within(summary).getByText('Jhumkas · Festive Picks')).toBeInTheDocument();

    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(breadcrumb).getByRole('link', { name: 'Earrings' })).toHaveAttribute(
      'href',
      '/c/earrings',
    );
    expect(within(breadcrumb).getByText('Kundan Pearl Jhumkas')).toHaveAttribute(
      'aria-current',
      'page',
    );

    expect(screen.getByText('Material')).toBeInTheDocument();
    expect(screen.getByText('Brass')).toBeInTheDocument();
    expect(screen.getByText('Country of origin')).toBeInTheDocument();
    expect(await screen.findByText('There are no reviews for this piece yet.')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'You may also like' })).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe('Kundan Pearl Jhumkas'));
  });

  it('offers the piece for the cart and the wishlist', async () => {
    renderApp('/p/kundan-pearl-jhumkas');
    expect(await screen.findByRole('button', { name: 'Add to cart' })).toBeEnabled();
    expect(screen.getByRole('group', { name: 'Quantity of Kundan Pearl Jhumkas' })).toBeVisible();
    // Anonymous: saving needs an account, and signing in comes back to this product.
    await waitFor(() =>
      expect(screen.getByRole('link', { name: 'Save to wishlist' })).toHaveAttribute(
        'href',
        '/login?returnTo=%2Fp%2Fkundan-pearl-jhumkas',
      ),
    );
  });

  it('shows the placeholder when the product has no image', async () => {
    renderApp('/p/kundan-pearl-jhumkas');
    expect(
      await screen.findByRole('img', { name: 'Kundan Pearl Jhumkas – image not available yet' }),
    ).toBeInTheDocument();
  });

  it('opens the variant named in the URL and moves between variants through the URL', async () => {
    const { user, location } = renderApp('/p/meenakari-ring?variant=RING-SLV-L&utm_source=mail');
    const summary = await screen.findByRole('region', { name: 'Product summary' });

    expect(within(summary).getByText('RING-SLV-L')).toBeInTheDocument();
    expect(within(summary).getByText('₹2,649')).toBeInTheDocument();
    expect(within(summary).getByText('Hurry — only a few left')).toBeInTheDocument();
    expect(within(summary).getByRole('button', { name: 'Colour Silver' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // Gold / Large is not sold: the picker says so, and picking Gold lands on Gold / Small.
    const gold = within(summary).getByRole('button', {
      name: 'Colour Gold (not available in this combination)',
    });
    await user.click(gold);
    await waitFor(() =>
      expect(location()).toBe('/p/meenakari-ring?variant=RING-GLD-S&utm_source=mail'),
    );
    expect(within(summary).getByText('RING-GLD-S')).toBeInTheDocument();
    expect(within(summary).getByText('₹2,249')).toBeInTheDocument();

    // Silver / Small exists but is sold out.
    await user.click(within(summary).getByRole('button', { name: 'Colour Silver (sold out)' }));
    await waitFor(() => expect(location()).toContain('variant=RING-SLV-S'));
    expect(within(summary).getByRole('button', { name: 'Sold out' })).toBeDisabled();
  });

  it('checks a pincode and refuses a malformed one without asking the API', async () => {
    const { user } = renderApp('/p/kundan-pearl-jhumkas');
    const input = await screen.findByLabelText('Delivery pincode');

    await user.type(input, '4110');
    await user.click(screen.getByRole('button', { name: 'Check' }));
    expect(await screen.findByText('Enter a valid 6-digit pincode.')).toBeInTheDocument();
    expect(requests.some((r) => r.startsWith('/shipping/serviceability'))).toBe(false);

    await user.clear(input);
    await user.type(input, '411001');
    await user.click(screen.getByRole('button', { name: 'Check' }));
    expect(await screen.findByText(/We deliver to/)).toHaveTextContent(
      'We deliver to 411001 (Pune) in 3–6 days.',
    );
    expect(requests).toContain('/shipping/serviceability?pincode=411001');
  });

  it('tells the visitor when delivery cannot be confirmed, without blocking', async () => {
    server.use(
      http.get(`${API}/shipping/serviceability`, () =>
        HttpResponse.json(
          envelope({
            pincode: '411001',
            serviceable: null,
            reason: 'CHECK_UNAVAILABLE',
            city: null,
            stateCode: null,
            estimatedDelivery: null,
            codAvailable: false,
          }),
        ),
      ),
    );
    const { user } = renderApp('/p/kundan-pearl-jhumkas');
    await user.type(await screen.findByLabelText('Delivery pincode'), '411001');
    await user.click(screen.getByRole('button', { name: 'Check' }));
    expect(await screen.findByText(/could not be confirmed right now/)).toBeInTheDocument();
  });

  it('shows a "no longer available" page for an unknown product', async () => {
    renderApp('/p/no-such-product');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'This piece is no longer available' }),
    ).toBeInTheDocument();
  });
});
