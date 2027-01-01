import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CHECKOUT_DRAFT_KEY, checkoutDraft } from '@/features/checkout';

import {
  ADDRESS_1,
  ADDRESS_2,
  addressBook,
  checkout,
  METHOD_EXPRESS,
  METHOD_STANDARD,
  ORDER_NUMBER,
  orderOf,
  QUOTE_HASH,
  QUOTE_HASH_2,
  refusal,
  summaryOf,
} from '../msw/checkout';
import { envelope } from '../msw/fixtures';
import { API, callsTo, http, HttpResponse, record, server } from '../msw/server';
import { customer, signedIn } from '../msw/session';
import { cartItem, shop, VARIANT_1 } from '../msw/shop';
import { renderApp } from '../renderApp';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** A verified customer with one piece in the cart and two addresses. */
function ready(): void {
  signedIn(customer, { addresses: addressBook });
  shop({ cart: [cartItem(VARIANT_1, 1)] });
}

/** As if the first three steps had been done in this tab. */
function chosen(paymentMethod: 'ONLINE' | 'COD' = 'COD'): void {
  window.sessionStorage.setItem(
    CHECKOUT_DRAFT_KEY,
    JSON.stringify({ addressId: ADDRESS_1, shippingMethodId: METHOD_STANDARD, paymentMethod }),
  );
  checkoutDraft.resetCache();
}

const idempotencyKeys = (): (string | null)[] =>
  callsTo('POST', '/checkout/orders').map((call) => call.headers.get('idempotency-key'));

describe('who may check out', () => {
  it('asks an anonymous visitor to sign in and comes back to the checkout', async () => {
    const { location } = renderApp('/checkout');
    await waitFor(() => expect(location()).toBe('/login?returnTo=%2Fcheckout'));
  });

  it('asks a customer without a verified email address to verify first', async () => {
    signedIn({ ...customer, emailVerified: false }, { addresses: addressBook });
    shop({ cart: [cartItem(VARIANT_1, 1)] });
    const { location } = renderApp('/checkout');
    await waitFor(() => expect(location()).toBe('/verify-email?returnTo=%2Fcheckout'));
  });

  it('has nothing to check out with an empty cart', async () => {
    signedIn(customer, { addresses: addressBook });
    shop();
    checkout();
    renderApp('/checkout/address');
    expect(await screen.findByRole('heading', { name: 'Your cart is empty' })).toBeInTheDocument();
  });

  it('sends a line that cannot be bought back to the cart', async () => {
    signedIn(customer, { addresses: addressBook });
    shop({
      cart: [
        cartItem(VARIANT_1, 1, {
          availability: { status: 'OUT_OF_STOCK', maxPurchasable: 0 },
          issues: [{ code: 'OUT_OF_STOCK' }],
        }),
      ],
    });
    checkout();
    const { location } = renderApp('/checkout/address');
    await waitFor(() => expect(location()).toBe('/cart'));
  });

  it('starts at the earliest step that is not done', async () => {
    ready();
    checkout();
    const { location } = renderApp('/checkout/review');
    await waitFor(() => expect(location()).toBe('/checkout/address'));
  });
});

describe('checkout steps', () => {
  it('goes through address, delivery, payment and review and places a cash-on-delivery order', async () => {
    ready();
    checkout();
    const { user, location } = renderApp('/checkout');

    // 1. Address: the default address is preselected.
    await waitFor(() => expect(location()).toBe('/checkout/address'));
    const addresses = await screen.findByRole('radiogroup', { name: 'Delivery address' });
    expect(within(addresses).getByRole('radio', { name: /12 MG Road/ })).toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Deliver to this address' }));

    // 2. Delivery: priced for this cart and this pincode.
    await waitFor(() => expect(location()).toBe('/checkout/shipping'));
    const standard = await screen.findByRole('radio', { name: /Standard delivery.*Free/ });
    expect(standard).toBeChecked();
    expect(screen.getByRole('radio', { name: /Express delivery.*₹149/ })).not.toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Continue to payment' }));

    // 3. Payment.
    await waitFor(() => expect(location()).toBe('/checkout/payment'));
    await user.click(await screen.findByRole('radio', { name: /Cash on delivery/ }));
    await user.click(screen.getByRole('button', { name: 'Review your order' }));

    // 4. Review: the API's amounts, then the order.
    await waitFor(() => expect(location()).toBe('/checkout/review'));
    const place = await screen.findByRole('button', { name: 'Place order · ₹2,249' });
    expect(screen.getByText('You save ₹329 on this order.')).toBeInTheDocument();
    expect(
      within(screen.getByRole('list', { name: 'Items in this order' })).getByText(
        'Kundan Pearl Jhumkas',
      ),
    ).toBeInTheDocument();

    await user.click(place);
    expect(screen.getByText('Please accept the terms to place the order.')).toBeInTheDocument();
    expect(callsTo('POST', '/checkout/orders')).toHaveLength(0);

    await user.click(screen.getByRole('checkbox', { name: /I agree to the/ }));
    await user.type(screen.getByLabelText(/Note for us/), 'Please gift wrap');
    await user.click(place);

    await waitFor(() => expect(location()).toBe(`/checkout/confirmation/${ORDER_NUMBER}`));
    expect(
      await screen.findByRole('heading', { name: 'Thank you — your order is placed' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Please keep ₹2,249 ready in cash/)).toBeInTheDocument();

    const summaries = callsTo('POST', '/checkout/summary').map((call) => call.body);
    expect(summaries[0]).toEqual({
      shippingAddressId: ADDRESS_1,
      shippingMethodId: METHOD_STANDARD,
      paymentMethod: 'ONLINE',
    });
    expect(summaries.at(-1)).toEqual({
      shippingAddressId: ADDRESS_1,
      shippingMethodId: METHOD_STANDARD,
      paymentMethod: 'COD',
    });
    expect(callsTo('POST', '/checkout/orders')).toHaveLength(1);
    expect(callsTo('POST', '/checkout/orders')[0]?.body).toEqual({
      shippingAddressId: ADDRESS_1,
      shippingMethodId: METHOD_STANDARD,
      paymentMethod: 'COD',
      quoteHash: QUOTE_HASH,
      customerNote: 'Please gift wrap',
      acceptTerms: true,
    });
    expect(idempotencyKeys()[0]).toMatch(UUID);
    // The checkout is over: nothing of it stays in the tab.
    await waitFor(() => expect(window.sessionStorage.getItem(CHECKOUT_DRAFT_KEY)).toBeNull());
  });

  it('says so when the pincode is not served', async () => {
    ready();
    checkout({ serviceable: false });
    chosen();
    renderApp('/checkout/shipping');
    expect(await screen.findByText(/We do not deliver to 411001 yet/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continue to payment' })).toBeDisabled();
  });

  it('offers cash on delivery only when the API does, and says why not', async () => {
    ready();
    checkout({
      summary: summaryOf({
        paymentMethods: [
          { method: 'ONLINE', available: true },
          { method: 'COD', available: false, reason: 'COD_DISABLED' },
        ],
      }),
    });
    chosen();
    renderApp('/checkout/payment');
    expect(await screen.findByRole('radio', { name: /Pay online/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /Cash on delivery/ })).toBeDisabled();
    expect(screen.getByText('Not offered at the moment.')).toBeInTheDocument();
  });

  it('hides online payment when the store does not take it and goes on with cash on delivery', async () => {
    ready();
    checkout({
      summary: summaryOf({
        paymentMethods: [
          { method: 'ONLINE', available: false, reason: 'ONLINE_DISABLED' },
          { method: 'COD', available: true, maxAmount: '5000.00' },
        ],
      }),
    });
    // "Pay online" was chosen before it was switched off: the review sends the customer back.
    chosen('ONLINE');
    const { user, location } = renderApp('/checkout/review');
    await waitFor(() => expect(location()).toBe('/checkout/payment'));
    expect(await screen.findByRole('radio', { name: /Cash on delivery/ })).toBeChecked();
    expect(screen.queryByRole('radio', { name: /Pay online/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Review your order' }));
    await waitFor(() => expect(location()).toBe('/checkout/review'));
    expect(await screen.findByRole('button', { name: /Place order/ })).toBeEnabled();
    expect(checkoutDraft.get().paymentMethod).toBe('COD');
  });

  it('names the limit for cash on delivery and the ways out when nothing else is open', async () => {
    ready();
    checkout({
      summary: summaryOf({
        paymentMethods: [
          { method: 'ONLINE', available: false, reason: 'ONLINE_DISABLED' },
          { method: 'COD', available: false, reason: 'COD_LIMIT_EXCEEDED', maxAmount: '2000.00' },
        ],
      }),
    });
    chosen();
    renderApp('/checkout/payment');
    expect(await screen.findByText('Only for orders up to ₹2,000.')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Cash on delivery/ })).toBeDisabled();
    expect(screen.getByRole('link', { name: 'change your cart' })).toHaveAttribute('href', '/cart');
    expect(screen.getByRole('button', { name: 'Review your order' })).toBeDisabled();
  });

  it('forgets the later choices when an earlier one changes', () => {
    chosen();
    checkoutDraft.choose({ addressId: ADDRESS_2 });
    expect(checkoutDraft.get()).toEqual({ addressId: ADDRESS_2 });

    chosen();
    checkoutDraft.choose({ shippingMethodId: METHOD_EXPRESS });
    expect(checkoutDraft.get()).toEqual({ addressId: ADDRESS_1, shippingMethodId: METHOD_EXPRESS });
  });

  it('keeps only what a draft may hold when the storage was tampered with', () => {
    window.sessionStorage.setItem(
      CHECKOUT_DRAFT_KEY,
      JSON.stringify({ addressId: '<img>', shippingMethodId: METHOD_STANDARD, paymentMethod: 'X' }),
    );
    checkoutDraft.resetCache();
    expect(checkoutDraft.get()).toEqual({ shippingMethodId: METHOD_STANDARD });
  });
});

describe('placing the order', () => {
  it('shows the new quote when prices changed, and places against it with a new key', async () => {
    ready();
    checkout();
    let quotes = 0;
    let attempts = 0;
    server.use(
      http.post(`${API}/checkout/summary`, async ({ request }) => {
        await record(request);
        quotes += 1;
        return HttpResponse.json(
          envelope(
            quotes === 1
              ? summaryOf()
              : summaryOf({
                  quoteHash: QUOTE_HASH_2,
                  totals: { ...summaryOf().totals, grandTotal: '2349.00' },
                }),
          ),
        );
      }),
      http.post(`${API}/checkout/orders`, async ({ request }) => {
        attempts += 1;
        if (attempts > 1) return undefined;
        await record(request);
        return refusal(
          409,
          'PRICE_CHANGED',
          'Prices in your cart have changed. Please review the updated summary.',
        );
      }),
    );
    chosen();
    const { user, location } = renderApp('/checkout/review');
    await user.click(await screen.findByRole('checkbox', { name: /I agree to the/ }));
    await user.click(screen.getByRole('button', { name: 'Place order · ₹2,249' }));

    expect(await screen.findByText(/Prices or availability changed/)).toBeInTheDocument();
    const again = await screen.findByRole('button', { name: 'Place order · ₹2,349' });
    await waitFor(() => expect(again).toBeEnabled());
    await user.click(again);

    await waitFor(() => expect(location()).toBe(`/checkout/confirmation/${ORDER_NUMBER}`));
    const bodies = callsTo('POST', '/checkout/orders').map(
      (call) => (call.body as { quoteHash: string }).quoteHash,
    );
    expect(bodies).toEqual([QUOTE_HASH, QUOTE_HASH_2]);
    const [first, second] = idempotencyKeys();
    expect(first).toMatch(UUID);
    expect(second).toMatch(UUID);
    expect(second).not.toBe(first);
  });

  it('repeats the same attempt after a lost connection, so no second order can result', async () => {
    ready();
    checkout();
    let attempts = 0;
    server.use(
      http.post(`${API}/checkout/orders`, async ({ request }) => {
        attempts += 1;
        if (attempts > 1) return undefined;
        await record(request);
        return HttpResponse.error();
      }),
    );
    chosen();
    const { user, location } = renderApp('/checkout/review');
    await user.click(await screen.findByRole('checkbox', { name: /I agree to the/ }));
    const place = screen.getByRole('button', { name: 'Place order · ₹2,249' });
    await user.click(place);
    expect(
      await screen.findByText(/We could not confirm that your order was placed/),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Place order · ₹2,249' }));
    await waitFor(() => expect(location()).toBe(`/checkout/confirmation/${ORDER_NUMBER}`));
    const [first, second] = idempotencyKeys();
    expect(first).toMatch(UUID);
    expect(second).toBe(first);
  });

  it('points to the cart when stock ran out', async () => {
    ready();
    checkout();
    server.use(
      http.post(`${API}/checkout/orders`, async ({ request }) => {
        await record(request);
        return refusal(
          409,
          'INSUFFICIENT_STOCK',
          'Some items in your cart are no longer available.',
          'INSUFFICIENT_STOCK',
        );
      }),
    );
    chosen();
    const { user } = renderApp('/checkout/review');
    await user.click(await screen.findByRole('checkbox', { name: /I agree to the/ }));
    await user.click(screen.getByRole('button', { name: 'Place order · ₹2,249' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Some items in your cart are no longer available.',
    );
    expect(screen.getByRole('link', { name: 'Review your cart' })).toHaveAttribute('href', '/cart');
  });
});

describe('online payment', () => {
  it('takes an online order to the payment page and is honest that no gateway is connected', async () => {
    ready();
    checkout();
    chosen('ONLINE');
    const { user, location } = renderApp('/checkout/review');
    await user.click(await screen.findByRole('checkbox', { name: /I agree to the/ }));
    await user.click(screen.getByRole('button', { name: 'Place order · ₹2,249' }));

    await waitFor(() => expect(location()).toBe(`/checkout/payment-status/${ORDER_NUMBER}`));
    expect(
      await screen.findByRole('heading', { name: 'Your order is waiting for payment' }),
    ).toBeInTheDocument();
    expect(await screen.findByText(/Online payment is not connected/)).toBeInTheDocument();
    expect(screen.getByText(/Nothing has been charged/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View order' })).toHaveAttribute(
      'href',
      `/orders/${ORDER_NUMBER}`,
    );
    // No proof of payment exists, so none is sent.
    expect(callsTo('POST', '/payments/verify')).toHaveLength(0);
  });

  it('moves on to the confirmation once the order is paid', async () => {
    ready();
    checkout({ orders: [orderOf({ paymentMethod: 'ONLINE', status: 'CONFIRMED' })] });
    const { location } = renderApp(`/checkout/payment-status/${ORDER_NUMBER}`);
    await waitFor(() => expect(location()).toBe(`/checkout/confirmation/${ORDER_NUMBER}`));
  });

  it('never shows an unpaid online order as confirmed', async () => {
    ready();
    checkout({
      orders: [
        orderOf({
          paymentMethod: 'ONLINE',
          status: 'PENDING_PAYMENT',
          actions: { ...orderOf().actions, canRetryPayment: true },
        }),
      ],
    });
    const { location } = renderApp(`/checkout/confirmation/${ORDER_NUMBER}`);
    await waitFor(() => expect(location()).toBe(`/checkout/payment-status/${ORDER_NUMBER}`));
  });

  it('offers another attempt after a failed payment, as one attempt per press', async () => {
    ready();
    checkout({
      orders: [
        orderOf({
          paymentMethod: 'ONLINE',
          status: 'PAYMENT_FAILED',
          actions: { ...orderOf().actions, canCancel: false, canRetryPayment: true },
        }),
      ],
    });
    const { user } = renderApp(`/checkout/payment-status/${ORDER_NUMBER}`);
    expect(
      await screen.findByRole('heading', { name: 'Your payment did not go through' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try payment again' }));
    await waitFor(() =>
      expect(callsTo('POST', `/me/orders/${ORDER_NUMBER}/retry-payment`)).toHaveLength(1),
    );
    expect(
      callsTo('POST', `/me/orders/${ORDER_NUMBER}/retry-payment`)[0]?.headers.get(
        'idempotency-key',
      ),
    ).toMatch(UUID);
  });
});
