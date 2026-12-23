import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { callsTo } from '../msw/server';
import { signedIn } from '../msw/session';
import { savedJhumkas, savedRing, shop } from '../msw/shop';
import { renderApp } from '../renderApp';

describe('wishlist', () => {
  it('asks an anonymous visitor to sign in and comes back', async () => {
    const { location } = renderApp('/wishlist');
    await waitFor(() => expect(location()).toBe('/login?returnTo=%2Fwishlist'));
  });

  it('lists the saved products with their price', async () => {
    signedIn();
    shop({ wishlist: [savedJhumkas, savedRing] });
    renderApp('/wishlist');
    const list = await screen.findByRole('list', { name: 'Saved products' });
    expect(within(list).getByRole('link', { name: 'Kundan Pearl Jhumkas' })).toHaveAttribute(
      'href',
      '/p/kundan-pearl-jhumkas',
    );
    expect(within(list).getByText('₹2,249')).toBeInTheDocument();
    expect(within(list).getByText('₹799 – ₹899')).toBeInTheDocument();
  });

  it('says so when nothing is saved', async () => {
    signedIn();
    shop();
    renderApp('/wishlist');
    expect(await screen.findByRole('heading', { name: 'Nothing saved yet' })).toBeInTheDocument();
  });

  it('moves a piece to the cart and takes it off the list', async () => {
    signedIn();
    shop({ wishlist: [savedJhumkas] });
    const { user } = renderApp('/wishlist');
    await user.click(
      await screen.findByRole('button', { name: 'Move Kundan Pearl Jhumkas to cart' }),
    );
    expect(await screen.findByRole('heading', { name: 'Nothing saved yet' })).toBeInTheDocument();
    expect(callsTo('POST', '/wishlist/items/w-1/move-to-cart')[0]?.body).toEqual({ quantity: 1 });
    expect(await screen.findByRole('link', { name: 'Cart, 1 item' })).toBeInTheDocument();
  });

  it('sends the visitor to the product when an option has to be chosen first', async () => {
    signedIn();
    shop({ wishlist: [savedRing] });
    const { user } = renderApp('/wishlist');
    await user.click(await screen.findByRole('button', { name: 'Move Meenakari Ring to cart' }));
    expect(await screen.findByText(/comes in several options/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Choose one' })).toHaveAttribute(
      'href',
      '/p/meenakari-ring',
    );
  });

  it('removes a saved piece', async () => {
    signedIn();
    shop({ wishlist: [savedJhumkas, savedRing] });
    const { user } = renderApp('/wishlist');
    await user.click(
      await screen.findByRole('button', { name: 'Remove Meenakari Ring from wishlist' }),
    );
    await waitFor(() => expect(screen.queryByText('Meenakari Ring')).not.toBeInTheDocument());
    expect(callsTo('DELETE', '/wishlist/items/w-9')).toHaveLength(1);
    expect(screen.getByText('Kundan Pearl Jhumkas')).toBeInTheDocument();
  });

  it('saves and unsaves from the product page', async () => {
    signedIn();
    shop();
    const { user } = renderApp('/p/kundan-pearl-jhumkas');
    const save = await screen.findByRole('button', { name: 'Save to wishlist' });
    await waitFor(() => expect(save).toBeEnabled());
    await user.click(save);
    const saved = await screen.findByRole('button', { name: 'Saved to wishlist' });
    expect(saved).toHaveAttribute('aria-pressed', 'true');
    expect(callsTo('POST', '/wishlist/items')[0]?.body).toEqual({ productId: 'p-1' });

    await waitFor(() => expect(saved).toBeEnabled());
    await user.click(saved);
    expect(await screen.findByRole('button', { name: 'Save to wishlist' })).toBeInTheDocument();
    expect(callsTo('DELETE', '/wishlist/items/w-new')).toHaveLength(1);
  });
});
