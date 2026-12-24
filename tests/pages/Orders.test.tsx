import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { addressBook, checkout, ORDER_NUMBER, orderOf } from '../msw/checkout';
import { callsTo, requests } from '../msw/server';
import { customer, signedIn } from '../msw/session';
import { shop } from '../msw/shop';
import { renderApp } from '../renderApp';

function account(): void {
  signedIn(customer, { addresses: addressBook });
  shop();
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('orders list', () => {
  it('lists the customer’s orders with status and total, each linking to its page', async () => {
    account();
    checkout({
      orders: [orderOf(), orderOf({ orderNumber: 'ORD-202612-00041', status: 'DELIVERED' })],
    });
    renderApp('/account/orders');
    const list = await screen.findByRole('list', { name: 'Your orders' });
    expect(within(list).getByRole('link', { name: `Order ${ORDER_NUMBER}` })).toHaveAttribute(
      'href',
      `/orders/${ORDER_NUMBER}`,
    );
    expect(within(list).getByText('Confirmed')).toBeInTheDocument();
    expect(within(list).getByText('Delivered')).toBeInTheDocument();
    expect(within(list).getAllByText('₹2,249')).toHaveLength(2);
    expect(requests).toContain('/me/orders?page=1&limit=10');
  });

  it('says so when there are none', async () => {
    account();
    checkout();
    renderApp('/account/orders');
    expect(await screen.findByRole('heading', { name: 'No orders yet' })).toBeInTheDocument();
  });

  it('asks an anonymous visitor to sign in', async () => {
    const { location } = renderApp(`/orders/${ORDER_NUMBER}`);
    await waitFor(() =>
      expect(location()).toBe(`/login?returnTo=${encodeURIComponent(`/orders/${ORDER_NUMBER}`)}`),
    );
  });
});

describe('order page', () => {
  it('shows the items, amounts, address and history of the order', async () => {
    account();
    checkout({ orders: [orderOf({ customerNote: 'Please gift wrap' })] });
    renderApp(`/orders/${ORDER_NUMBER}`);
    expect(
      await screen.findByRole('heading', { level: 1, name: `Order ${ORDER_NUMBER}` }),
    ).toBeInTheDocument();
    expect(screen.getByText('Kundan Pearl Jhumkas')).toBeInTheDocument();
    const totals = screen.getByRole('region', { name: 'Order total' });
    expect(within(totals).getByText('Free')).toBeInTheDocument();
    expect(within(totals).getAllByText('₹2,249')).toHaveLength(2);
    expect(screen.getByText('12 MG Road')).toBeInTheDocument();
    expect(screen.getByText('Please gift wrap')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Order history' })).toBeInTheDocument();
  });

  it('reaches the same page through the account alias', async () => {
    account();
    checkout({ orders: [orderOf()] });
    const { location } = renderApp(`/account/orders/${ORDER_NUMBER}`);
    await waitFor(() => expect(location()).toBe(`/orders/${ORDER_NUMBER}`));
  });

  it('answers an order that is not the customer’s like one that does not exist', async () => {
    account();
    checkout();
    renderApp(`/orders/${ORDER_NUMBER}`);
    expect(await screen.findByRole('heading', { name: 'Order not found' })).toBeInTheDocument();
  });

  it('cancels with a reason, and wants the reason in words when it is "another"', async () => {
    account();
    checkout({ orders: [orderOf()] });
    const { user } = renderApp(`/orders/${ORDER_NUMBER}`);
    await user.click(await screen.findByRole('button', { name: 'Cancel order' }));
    const form = screen.getByRole('form', { name: 'Cancel order' });
    await user.selectOptions(within(form).getByLabelText('Reason'), 'OTHER');
    await user.click(within(form).getByRole('button', { name: 'Confirm: cancel order' }));
    expect(within(form).getByText('Please tell us the reason.')).toBeInTheDocument();
    expect(callsTo('POST', `/me/orders/${ORDER_NUMBER}/cancel`)).toHaveLength(0);

    await user.type(within(form).getByLabelText(/Tell us more/), 'Ordered the wrong size');
    await user.click(within(form).getByRole('button', { name: 'Confirm: cancel order' }));
    expect(await screen.findByText('Cancelled')).toBeInTheDocument();
    expect(callsTo('POST', `/me/orders/${ORDER_NUMBER}/cancel`)[0]?.body).toEqual({
      reasonCode: 'OTHER',
      comment: 'Ordered the wrong size',
    });
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeInTheDocument(),
    );
  });

  it('asks for a cancellation when the order is already being prepared', async () => {
    account();
    checkout({
      orders: [
        orderOf({
          status: 'PROCESSING',
          actions: { ...orderOf().actions, canCancel: false, canRequestCancellation: true },
        }),
      ],
    });
    renderApp(`/orders/${ORDER_NUMBER}`);
    expect(await screen.findByRole('button', { name: 'Request cancellation' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeInTheDocument();
  });

  it('downloads an invoice with the session, not through a link', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:invoice');
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    account();
    checkout({
      orders: [
        orderOf({
          status: 'DELIVERED',
          invoices: [
            {
              invoiceNumber: 'INV/2026/000012',
              type: 'TAX_INVOICE',
              issuedAt: '2026-12-24T08:00:00.000Z',
            },
          ],
        }),
      ],
    });
    const { user } = renderApp(`/orders/${ORDER_NUMBER}`);
    await user.click(
      await screen.findByRole('button', { name: 'Download tax invoice INV/2026/000012' }),
    );
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    expect(requests).toContain(
      `/me/orders/${ORDER_NUMBER}/invoice?type=TAX_INVOICE&invoiceNumber=INV%2F2026%2F000012`,
    );
    const call = callsTo('GET', `/me/orders/${ORDER_NUMBER}/invoice`)[0];
    expect(call?.headers.get('authorization')).toBe('Bearer access-1');
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
  });

  it('shows where the parcel is when the order has shipped', async () => {
    account();
    checkout({
      orders: [
        orderOf({
          status: 'SHIPPED',
          shipments: [
            {
              shipmentNumber: 'SHP-1',
              status: 'IN_TRANSIT',
              courier: 'Demo Courier',
              awb: 'AWB123',
              trackingUrl: 'https://track.example/AWB123',
            },
          ],
        }),
      ],
    });
    renderApp(`/orders/${ORDER_NUMBER}`);
    expect(await screen.findByText('Arrived at the sorting centre')).toBeInTheDocument();
    expect(screen.getByText(/Pune Hub/)).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /Track on the courier/ });
    expect(link).toHaveAttribute('href', 'https://track.example/AWB123');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('offers a review for each piece of a delivered order, and for no other order', async () => {
    const productId = 'cccccccc-1111-4111-8111-cccccccccccc';
    const delivered = orderOf({
      status: 'DELIVERED',
      items: [{ ...orderOf().items[0]!, productId }],
      actions: { ...orderOf().actions, canCancel: false, reviewableProductIds: [productId] },
    });
    account();
    checkout({ orders: [delivered, orderOf({ orderNumber: 'ORD-202612-00041' })] });
    const first = renderApp(`/orders/${ORDER_NUMBER}`);
    expect(
      await screen.findByRole('link', { name: 'Write a review of Kundan Pearl Jhumkas' }),
    ).toHaveAttribute('href', `/account/reviews?productId=${productId}&order=${ORDER_NUMBER}`);
    first.unmount();

    renderApp('/orders/ORD-202612-00041');
    await screen.findByRole('heading', { level: 1, name: 'Order ORD-202612-00041' });
    expect(screen.queryByRole('link', { name: /Write a review/ })).not.toBeInTheDocument();
  });

  it('leads an unpaid online order to its payment page', async () => {
    account();
    checkout({
      orders: [
        orderOf({
          paymentMethod: 'ONLINE',
          status: 'PENDING_PAYMENT',
          actions: { ...orderOf().actions, canRetryPayment: true },
        }),
      ],
    });
    renderApp(`/orders/${ORDER_NUMBER}`);
    expect(await screen.findByRole('link', { name: 'Complete payment' })).toHaveAttribute(
      'href',
      `/checkout/payment-status/${ORDER_NUMBER}`,
    );
  });
});
