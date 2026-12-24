import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { errorEnvelope } from '../msw/fixtures';
import { API, callsTo, http, HttpResponse, requests, server } from '../msw/server';
import {
  DELIVERED_ORDER,
  ORDER_ITEM_ID,
  pendingReview,
  PRODUCT_ID,
  publishedReview,
  refusals,
  rejectedReview,
  reviews,
} from '../msw/reviews';
import { signedIn } from '../msw/session';
import { shop } from '../msw/shop';
import { renderApp } from '../renderApp';

const FORM = `/account/reviews?productId=${PRODUCT_ID}`;
const POST_PATH = `/products/${PRODUCT_ID}/reviews`;

const cardOf = (productName: string): HTMLElement => {
  const list = screen.getByRole('list', { name: 'Your reviews' });
  const card = within(list)
    .getAllByRole('listitem')
    .find((item) => within(item).queryByRole('link', { name: productName }));
  if (card === undefined) throw new Error(`no review of ${productName}`);
  return card;
};

describe('my reviews', () => {
  it('asks an anonymous visitor to sign in and comes back to the form', async () => {
    const { location } = renderApp(FORM);
    await waitFor(() => expect(location()).toBe(`/login?returnTo=${encodeURIComponent(FORM)}`));
  });

  it('lists the reviews with their status, product, rating, text and date', async () => {
    signedIn();
    reviews({ mine: [pendingReview, publishedReview, rejectedReview] });
    renderApp('/account/reviews');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Your reviews' }),
    ).toBeInTheDocument();
    await screen.findByRole('list', { name: 'Your reviews' });
    expect(requests).toContain('/me/reviews?limit=10&page=1');

    const pending = within(cardOf('Kundan Pearl Jhumkas'));
    expect(pending.getByRole('link', { name: 'Kundan Pearl Jhumkas' })).toHaveAttribute(
      'href',
      '/p/kundan-pearl-jhumkas',
    );
    expect(pending.getByText('Awaiting approval')).toBeInTheDocument();
    expect(pending.getByRole('img', { name: '4 out of 5 stars' })).toBeInTheDocument();
    expect(pending.getByText('Lovely pair')).toBeInTheDocument();
    expect(pending.getByText(/The pearls catch the light\./)).toBeInTheDocument();
    expect(pending.getByText('Written on 20 Dec 2026')).toBeInTheDocument();
    expect(
      pending.getByText('It will appear on the product page once it is approved.'),
    ).toBeInTheDocument();

    const published = within(cardOf('Classic Pearl Studs'));
    expect(published.getByText('Published')).toBeInTheDocument();
    expect(published.getByRole('img', { name: '5 out of 5 stars' })).toBeInTheDocument();

    const rejected = within(cardOf('Meenakari Ring'));
    expect(rejected.getByText('Not published')).toBeInTheDocument();
    expect(rejected.getByText(/This review was not approved/)).toBeInTheDocument();

    // No product is named in the address: the form stays closed.
    expect(screen.queryByRole('button', { name: 'Send review' })).not.toBeInTheDocument();
  });

  it('says so when the customer has written no review', async () => {
    signedIn();
    reviews();
    renderApp('/account/reviews');
    expect(await screen.findByRole('heading', { name: 'No reviews yet' })).toBeInTheDocument();
    expect(screen.getByText('Review pieces from your delivered orders.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to your orders' })).toHaveAttribute(
      'href',
      '/account/orders',
    );
  });

  it('pages through a long list by the address', async () => {
    signedIn();
    const many = Array.from({ length: 12 }, (_, index) => ({
      ...publishedReview,
      id: `r-${index}`,
      body: `Review number ${index + 1}.`,
    }));
    reviews({ mine: many });
    renderApp('/account/reviews?page=2');

    expect(await screen.findByText('Review number 11.')).toBeInTheDocument();
    expect(screen.getByText('Review number 12.')).toBeInTheDocument();
    expect(screen.queryByText('Review number 1.')).not.toBeInTheDocument();
    expect(requests).toContain('/me/reviews?limit=10&page=2');
    const pagination = within(screen.getByRole('navigation', { name: 'Pagination' }));
    expect(pagination.getByText('Page 2 of 2')).toBeInTheDocument();
    expect(pagination.getByRole('link', { name: 'Previous' })).toHaveAttribute(
      'href',
      '/account/reviews',
    );
  });

  it('shows the load failure with a way to try again', async () => {
    signedIn();
    server.use(
      http.get(`${API}/me/reviews`, () =>
        HttpResponse.json(errorEnvelope('INTERNAL_ERROR', 'Something went wrong.'), {
          status: 500,
        }),
      ),
    );
    renderApp('/account/reviews');
    expect(
      await screen.findByRole('heading', { name: 'We could not load your reviews.' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});

describe('writing a review', () => {
  it('sends the review for the order item and says it waits for approval', async () => {
    signedIn();
    reviews();
    const { user, location } = renderApp(`${FORM}&order=${DELIVERED_ORDER}`);

    const form = within(await screen.findByRole('region', { name: 'Write a review' }));
    expect(
      await form.findByText(
        (_, node) =>
          node?.tagName === 'P' &&
          node.textContent ===
            `You are reviewing Kundan Pearl Jhumkas from order ${DELIVERED_ORDER}.`,
      ),
    ).toBeInTheDocument();

    const rating = form.getByRole('radiogroup', { name: 'Your rating' });
    expect(rating).toBeRequired();
    await user.click(within(rating).getByRole('radio', { name: '4 stars' }));
    expect(within(rating).getByRole('radio', { name: '4 stars' })).toBeChecked();
    await user.type(form.getByLabelText(/^Title/), 'Lovely pair');
    await user.type(form.getByLabelText('Your review'), 'Light to wear and well finished.');
    await user.click(form.getByRole('button', { name: 'Send review' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Thank you. Your review has been received and will appear on the product page once it is approved.',
    );
    expect(callsTo('POST', POST_PATH)).toHaveLength(1);
    expect(callsTo('POST', POST_PATH)[0]?.body).toEqual({
      rating: 4,
      title: 'Lovely pair',
      body: 'Light to wear and well finished.',
      orderItemId: ORDER_ITEM_ID,
    });

    // The form is closed in the address as well, and the new review is in the list.
    expect(location()).toBe('/account/reviews');
    expect(screen.queryByRole('button', { name: 'Send review' })).not.toBeInTheDocument();
    await waitFor(() =>
      expect(within(cardOf('Kundan Pearl Jhumkas')).getByText('Awaiting approval')).toBeVisible(),
    );
  });

  it('leaves out an empty title, trims the text and reports an immediate publication', async () => {
    signedIn();
    reviews({ moderation: 'POST' });
    const { user } = renderApp(`${FORM}&product=kundan-pearl-jhumkas`);

    const form = within(await screen.findByRole('region', { name: 'Write a review' }));
    // The name comes from the product the slug names, and only because its id matches.
    expect(await form.findByRole('link', { name: 'Kundan Pearl Jhumkas' })).toHaveAttribute(
      'href',
      '/p/kundan-pearl-jhumkas',
    );
    await user.click(form.getByRole('radio', { name: '5 stars' }));
    await user.type(form.getByLabelText('Your review'), '  Exactly as pictured.  ');
    await user.click(form.getByRole('button', { name: 'Send review' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Thank you. Your review is now published on the product page.',
    );
    expect(callsTo('POST', POST_PATH)[0]?.body).toEqual({
      rating: 5,
      body: 'Exactly as pictured.',
    });
  });

  it('does not show a product name the address cannot back up', async () => {
    signedIn();
    reviews();
    // The slug is another product's, and the order is not this customer's.
    renderApp(`${FORM}&product=meenakari-ring&order=ORD-261201-00099`);

    const form = within(await screen.findByRole('region', { name: 'Write a review' }));
    expect(await form.findByRole('button', { name: 'Send review' })).toBeInTheDocument();
    await waitFor(() => expect(requests).toContain('/products/meenakari-ring'));
    expect(requests).toContain('/me/orders/ORD-261201-00099');
    expect(form.queryByText(/You are reviewing/)).not.toBeInTheDocument();
  });

  it('checks the review before sending anything', async () => {
    signedIn();
    reviews();
    const { user } = renderApp(FORM);

    const form = within(await screen.findByRole('region', { name: 'Write a review' }));
    await user.type(form.getByLabelText(/^Title/), 'ab');
    await user.type(form.getByLabelText('Your review'), 'Too short');
    await user.click(form.getByRole('button', { name: 'Send review' }));

    const rating = await form.findByRole('radiogroup', { name: 'Your rating' });
    expect(rating).toBeInvalid();
    expect(rating).toHaveAccessibleDescription('Choose a rating from 1 to 5 stars.');
    expect(form.getByLabelText(/^Title/)).toHaveAccessibleDescription(
      'Use at least 3 characters, or leave the title empty.',
    );
    const text = form.getByLabelText('Your review');
    expect(text).toBeInvalid();
    expect(text).toHaveAccessibleDescription(
      '10 to 2,000 characters. Plain text only. Write at least 10 characters.',
    );
    expect(callsTo('POST', POST_PATH)).toHaveLength(0);
  });

  it.each([
    ['has not received the product', refusals.notPurchased],
    ['has reviewed the product before', refusals.alreadyReviewed],
  ])('shows the refusal of the API when the customer %s', async (_, refuse) => {
    signedIn();
    reviews({ refuse });
    const { user, location } = renderApp(FORM);

    const form = within(await screen.findByRole('region', { name: 'Write a review' }));
    await user.click(form.getByRole('radio', { name: '3 stars' }));
    await user.type(form.getByLabelText('Your review'), 'A fair piece for the price.');
    await user.click(form.getByRole('button', { name: 'Send review' }));

    expect(await form.findByRole('alert')).toHaveTextContent(refuse.message);
    // Nothing was saved: the form stays open and no thanks are shown.
    expect(location()).toBe(FORM);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(callsTo('POST', POST_PATH)[0]?.body).toEqual({
      rating: 3,
      body: 'A fair piece for the price.',
    });
  });

  it('puts a field error of the API on its field', async () => {
    signedIn();
    reviews({ refuse: refusals.textTooShort });
    const { user } = renderApp(FORM);

    const form = within(await screen.findByRole('region', { name: 'Write a review' }));
    await user.click(form.getByRole('radio', { name: '2 stars' }));
    await user.type(form.getByLabelText('Your review'), '<b>Nice</b> <i>one</i>');
    await user.click(form.getByRole('button', { name: 'Send review' }));

    const text = form.getByLabelText('Your review');
    await waitFor(() => expect(text).toBeInvalid());
    expect(text).toHaveAccessibleDescription(
      '10 to 2,000 characters. Plain text only. Review text must be 10–2000 characters (HTML is not allowed).',
    );
    expect(form.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('refuses a product id that is not one, without asking the API', async () => {
    signedIn();
    reviews({ mine: [publishedReview] });
    renderApp('/account/reviews?productId=p-1%27%20OR%201=1');

    expect(await screen.findByRole('alert')).toHaveTextContent('This review link is not valid.');
    expect(screen.queryByRole('button', { name: 'Send review' })).not.toBeInTheDocument();
    // The customer's reviews are still there.
    expect(await screen.findByRole('list', { name: 'Your reviews' })).toBeInTheDocument();
    expect(requests.some((request) => request.startsWith('/products/'))).toBe(false);
  });
});

describe('the way to the form from the product page', () => {
  const form = `/account/reviews?productId=${PRODUCT_ID}&product=kundan-pearl-jhumkas`;

  it('asks an anonymous visitor to sign in, and returns to the form', async () => {
    reviews();
    renderApp('/p/kundan-pearl-jhumkas');
    const section = within(await screen.findByRole('region', { name: 'Customer reviews' }));
    expect(await section.findByRole('link', { name: 'Sign in to write a review' })).toHaveAttribute(
      'href',
      `/login?returnTo=${encodeURIComponent(form)}`,
    );
    expect(
      section.getByText('Only customers who have received this piece can review it.'),
    ).toBeInTheDocument();
  });

  it('takes a signed-in customer straight to the form', async () => {
    signedIn();
    shop();
    reviews();
    renderApp('/p/kundan-pearl-jhumkas');
    const section = within(await screen.findByRole('region', { name: 'Customer reviews' }));
    expect(await section.findByRole('link', { name: 'Write a review' })).toHaveAttribute(
      'href',
      form,
    );
    // The entry reads the product the page already loaded; it asks for nothing more.
    expect(requests.filter((request) => request === '/products/kundan-pearl-jhumkas')).toHaveLength(
      1,
    );
  });
});
