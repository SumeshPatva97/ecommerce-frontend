import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { guestCart, GUEST_CART_KEY } from '@/features/cart';

import { envelope } from '../msw/fixtures';
import { API, callsTo, http, HttpResponse, record, requests, server } from '../msw/server';
import { sessionPayload, signedIn } from '../msw/session';
import { cartItem, shop, VARIANT_1, VARIANT_2 } from '../msw/shop';
import { renderApp } from '../renderApp';

const storedLines = (): { variantId: string; quantity: number }[] =>
  JSON.parse(window.localStorage.getItem(GUEST_CART_KEY) ?? '[]') as {
    variantId: string;
    quantity: number;
  }[];

const jhumkas = () => screen.getByRole('group', { name: 'Quantity of Kundan Pearl Jhumkas' });

describe('guest cart', () => {
  it('adds from the product page into this browser only, and counts it in the header', async () => {
    const { user } = renderApp('/p/kundan-pearl-jhumkas');
    await user.click(await screen.findByRole('button', { name: 'Increase quantity' }));
    await user.click(screen.getByRole('button', { name: 'Add to cart' }));

    expect(await screen.findByText(/Added to your cart/)).toBeInTheDocument();
    expect(storedLines()).toEqual([expect.objectContaining({ variantId: VARIANT_1, quantity: 2 })]);
    // Only ids and quantities are kept: no price, no name.
    expect(window.localStorage.getItem(GUEST_CART_KEY)).not.toMatch(/2249|Jhumkas/);
    expect(screen.getByRole('link', { name: 'Cart, 2 items' })).toHaveAttribute('href', '/cart');
    expect(callsTo('POST', '/cart/items')).toHaveLength(0);
  });

  it('never lets a line grow beyond what one order may hold', async () => {
    guestCart.add(VARIANT_1, 4, 5);
    const { user } = renderApp('/p/kundan-pearl-jhumkas');
    await user.click(await screen.findByRole('button', { name: 'Increase quantity' }));
    await user.click(screen.getByRole('button', { name: 'Add to cart' }));
    await screen.findByText(/Added to your cart/);
    expect(storedLines()[0]?.quantity).toBe(5);

    await user.click(screen.getByRole('button', { name: 'Add to cart' }));
    expect(await screen.findByText(/already holds the most we can sell/)).toBeInTheDocument();
    expect(storedLines()[0]?.quantity).toBe(5);
  });

  it('shows the lines with today’s catalogue data and an indicative subtotal', async () => {
    guestCart.add(VARIANT_1, 2, 5);
    guestCart.add(VARIANT_2, 1, 2);
    renderApp('/cart');

    const list = await screen.findByRole('list', { name: 'Items in your cart' });
    expect(await within(list).findByText('Kundan Pearl Jhumkas')).toBeInTheDocument();
    expect(within(list).getByText('Temple Coin Necklace')).toBeInTheDocument();
    expect(within(list).getByText('₹4,498')).toBeInTheDocument();
    const summary = screen.getByRole('region', { name: 'Order summary' });
    expect(within(summary).getByText('₹5,597')).toBeInTheDocument();
    expect(within(summary).getByRole('link', { name: 'Sign in to check out' })).toHaveAttribute(
      'href',
      '/login?returnTo=%2Fcart',
    );
    // A coupon needs the server cart.
    expect(screen.queryByLabelText('Coupon code')).not.toBeInTheDocument();
    expect(requests.some((r) => r.startsWith('/products?') && r.includes('variantIds='))).toBe(
      true,
    );
    expect(requests).not.toContain('/cart');
  });

  it('changes a quantity, stops at the limit and removes a line', async () => {
    guestCart.add(VARIANT_2, 1, 2);
    const { user } = renderApp('/cart');
    const group = await screen.findByRole('group', { name: 'Quantity of Temple Coin Necklace' });
    await user.click(within(group).getByRole('button', { name: 'Increase quantity' }));
    await waitFor(() => expect(storedLines()[0]?.quantity).toBe(2));
    expect(within(group).getByRole('button', { name: 'Increase quantity' })).toBeDisabled();
    expect(await screen.findByText('₹2,198', { selector: 'p' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove Temple Coin Necklace' }));
    expect(await screen.findByRole('heading', { name: 'Your cart is empty' })).toBeInTheDocument();
    expect(window.localStorage.getItem(GUEST_CART_KEY)).toBeNull();
  });

  it('marks a line the catalogue no longer has and keeps it out of the subtotal', async () => {
    guestCart.add(VARIANT_1, 1, 5);
    guestCart.add('99999999-9999-4999-8999-999999999999', 1, 5);
    renderApp('/cart');
    expect(await screen.findByText('This item is no longer available')).toBeInTheDocument();
    const summary = screen.getByRole('region', { name: 'Order summary' });
    expect(within(summary).getByText('₹2,249')).toBeInTheDocument();
    expect(screen.getByText(/Remove the items that can no longer be bought/)).toBeInTheDocument();
  });

  it('ignores storage content that is not a well-formed cart', async () => {
    window.localStorage.setItem(
      GUEST_CART_KEY,
      JSON.stringify([
        { variantId: '<script>', quantity: 1 },
        { variantId: VARIANT_1, quantity: -3 },
        { variantId: VARIANT_2, quantity: 500, addedAt: 'x' },
        'nonsense',
      ]),
    );
    guestCart.resetCache();
    expect(guestCart.lines()).toEqual([{ variantId: VARIANT_2, quantity: 99, addedAt: 'x' }]);
    window.localStorage.setItem(GUEST_CART_KEY, '{not json');
    guestCart.resetCache();
    expect(guestCart.lines()).toEqual([]);
    renderApp('/cart');
    expect(await screen.findByRole('heading', { name: 'Your cart is empty' })).toBeInTheDocument();
  });
});

describe('signing in with a guest cart', () => {
  it('moves the guest lines into the customer’s cart once and clears them from the browser', async () => {
    guestCart.add(VARIANT_1, 2, 5);
    const state = shop({ cart: [cartItem(VARIANT_2, 1)] });
    server.use(
      http.post(`${API}/auth/login`, async ({ request }) => {
        await record(request);
        signedIn();
        return HttpResponse.json(envelope(sessionPayload()));
      }),
    );
    const { user, location } = renderApp('/login?returnTo=%2Fcart');
    await user.type(await screen.findByLabelText('Email address'), 'asha@example.com');
    await user.type(screen.getByLabelText('Password'), 'correct horse battery');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => expect(location()).toBe('/cart'));
    const list = await screen.findByRole('list', { name: 'Items in your cart' });
    expect(await within(list).findByText('Kundan Pearl Jhumkas')).toBeInTheDocument();
    expect(within(list).getByText('Temple Coin Necklace')).toBeInTheDocument();
    expect(callsTo('POST', '/cart/merge')).toHaveLength(1);
    expect(callsTo('POST', '/cart/merge')[0]?.body).toEqual({
      items: [{ variantId: VARIANT_1, quantity: 2 }],
    });
    await waitFor(() => expect(window.localStorage.getItem(GUEST_CART_KEY)).toBeNull());
    expect(state.items()).toHaveLength(2);
    expect(await screen.findByRole('link', { name: 'Cart, 3 items' })).toBeInTheDocument();
  });

  it('keeps the guest lines when the merge fails, to offer them again later', async () => {
    guestCart.add(VARIANT_1, 1, 5);
    signedIn();
    shop();
    server.use(
      http.post(`${API}/cart/merge`, async ({ request }) => {
        await record(request);
        return new HttpResponse(null, { status: 503 });
      }),
    );
    renderApp('/cart');
    await waitFor(() => expect(callsTo('POST', '/cart/merge')).toHaveLength(1));
    expect(await screen.findByRole('heading', { name: 'Your cart is empty' })).toBeInTheDocument();
    expect(storedLines()).toHaveLength(1);
  });
});

describe('customer cart', () => {
  it('shows the API’s lines and totals and sends every change to the API', async () => {
    signedIn();
    shop({ cart: [cartItem(VARIANT_1, 1), cartItem(VARIANT_2, 1)] });
    const { user } = renderApp('/cart');

    const summary = await screen.findByRole('region', { name: 'Order summary' });
    // Subtotal and estimated total: nothing is taken off yet.
    expect(await within(summary).findAllByText('₹3,348')).toHaveLength(2);
    expect(within(summary).getByText('Calculated at checkout')).toBeInTheDocument();
    expect(within(summary).getByRole('link', { name: 'Checkout' })).toHaveAttribute(
      'href',
      '/checkout',
    );

    await user.click(within(jhumkas()).getByRole('button', { name: 'Increase quantity' }));
    expect(await within(summary).findAllByText('₹5,597')).toHaveLength(2);
    expect(callsTo('PATCH', '/cart/items/ci-1')[0]?.body).toEqual({ quantity: 2 });

    await user.click(screen.getByRole('button', { name: 'Remove Temple Coin Necklace' }));
    await waitFor(() => expect(screen.queryByText('Temple Coin Necklace')).not.toBeInTheDocument());
    expect(callsTo('DELETE', '/cart/items/ci-2')).toHaveLength(1);
    expect(window.localStorage.getItem(GUEST_CART_KEY)).toBeNull();
  });

  it('adds from the product page through the API', async () => {
    signedIn();
    shop();
    const { user } = renderApp('/p/kundan-pearl-jhumkas');
    await screen.findByRole('link', { name: 'Your account' });
    await user.click(await screen.findByRole('button', { name: 'Add to cart' }));
    expect(await screen.findByText(/Added to your cart/)).toBeInTheDocument();
    expect(callsTo('POST', '/cart/items')[0]?.body).toEqual({ variantId: VARIANT_1, quantity: 1 });
    expect(await screen.findByRole('link', { name: 'Cart, 1 item' })).toBeInTheDocument();
    expect(window.localStorage.getItem(GUEST_CART_KEY)).toBeNull();
  });

  it('applies a coupon, shows the saving, and reports a refused code', async () => {
    signedIn();
    shop({ cart: [cartItem(VARIANT_1, 1)] });
    const { user } = renderApp('/cart');

    await user.type(await screen.findByLabelText('Coupon code'), 'wrong');
    await user.click(screen.getByRole('button', { name: 'Apply' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('This coupon code is not valid.');

    await user.clear(screen.getByLabelText('Coupon code'));
    await user.type(screen.getByLabelText('Coupon code'), 'festive100');
    await user.click(screen.getByRole('button', { name: 'Apply' }));
    expect(await screen.findByText(/applied — you save/)).toBeInTheDocument();
    const summary = screen.getByRole('region', { name: 'Order summary' });
    expect(within(summary).getByText('− ₹100')).toBeInTheDocument();
    expect(within(summary).getByText('₹2,149')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove coupon' }));
    expect(await screen.findByLabelText('Coupon code')).toBeInTheDocument();
    expect(callsTo('DELETE', '/cart/coupon')).toHaveLength(1);
  });

  it('explains a line that cannot be bought and holds back the checkout', async () => {
    signedIn();
    shop({
      cart: [
        cartItem(VARIANT_1, 1),
        cartItem(VARIANT_2, 1, {
          availability: { status: 'OUT_OF_STOCK', maxPurchasable: 0 },
          issues: [{ code: 'OUT_OF_STOCK' }],
        }),
      ],
    });
    renderApp('/cart');
    expect(await screen.findByText('Sold out. Remove it to continue.')).toBeInTheDocument();
    expect(
      screen.queryByRole('group', { name: 'Quantity of Temple Coin Necklace' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Checkout' })).not.toBeInTheDocument();
  });

  it('reports a refused quantity change and reloads the cart', async () => {
    signedIn();
    shop({
      cart: [cartItem(VARIANT_1, 2, { availability: { status: 'IN_STOCK', maxPurchasable: 5 } })],
    });
    server.use(
      http.patch(`${API}/cart/items/:itemId`, async ({ request }) => {
        await record(request);
        return HttpResponse.json(
          {
            success: false,
            error: {
              code: 'INSUFFICIENT_STOCK',
              message: 'Only 2 left of this item.',
              details: [{ field: 'quantity', code: 'INSUFFICIENT_STOCK', message: 'Only 2 left.' }],
            },
            requestId: 'req_409',
          },
          { status: 409 },
        );
      }),
    );
    const { user } = renderApp('/cart');
    await user.click(
      within(
        await screen.findByRole('group', { name: 'Quantity of Kundan Pearl Jhumkas' }),
      ).getByRole('button', { name: 'Increase quantity' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Only 2 left.');
    await waitFor(() => expect(requests.filter((r) => r === '/cart').length).toBeGreaterThan(1));
  });
});
