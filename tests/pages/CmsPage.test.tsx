import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { aboutUs, cmsPages, hostilePage, shippingPolicy } from '../msw/content';
import { envelope, errorEnvelope } from '../msw/fixtures';
import { API, http, HttpResponse, requests, server } from '../msw/server';
import { renderApp } from '../renderApp';

declare global {
  interface Window {
    hacked?: boolean;
  }
}

const pageRequests = () => requests.filter((r) => r.startsWith('/cms/pages/'));

afterEach(() => {
  delete window.hacked;
});

describe('CMS page', () => {
  it('shows a policy with its text, links, date of change and metadata', async () => {
    cmsPages();
    renderApp('/pages/shipping-policy');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Shipping policy' }),
    ).toBeInTheDocument();
    const main = screen.getByRole('main');
    expect(
      within(main).getByRole('heading', { level: 2, name: 'Delivery times' }),
    ).toBeInTheDocument();
    expect(within(main).getByText('2 working days').tagName).toBe('STRONG');
    expect(within(main).getByText('Pan-India delivery').tagName).toBe('LI');

    // A path of this site stays inside the application; any other link cannot reach back.
    expect(within(main).getByRole('link', { name: 'FAQ' })).toHaveAttribute('href', '/pages/faq');
    const outside = within(main).getByRole('link', { name: 'track a parcel' });
    expect(outside).toHaveAttribute('href', 'https://courier.example/track');
    expect(outside).toHaveAttribute('rel', 'noopener noreferrer');

    expect(within(main).getByText('Last updated: 1 Nov 2026')).toBeInTheDocument();
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(breadcrumb).getByText('Shipping policy')).toHaveAttribute('aria-current', 'page');

    expect(pageRequests()).toEqual(['/cms/pages/shipping-policy']);
    await waitFor(() => expect(document.title).toBe('Shipping policy | Demo Jewels'));
    expect(document.querySelector('meta[name="description"]')).toHaveAttribute(
      'content',
      'How and when we ship.',
    );
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toMatch(
      /\/pages\/shipping-policy$/,
    );
  });

  it('lists the sections of a longer page and shows its table', async () => {
    cmsPages();
    renderApp('/pages/about-us');

    const contents = await screen.findByRole('navigation', { name: 'On this page' });
    const links = within(contents).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      'Our craft',
      'Our promise',
      'Our craft',
    ]);
    // Every entry leads to its own heading, also when two headings read the same.
    const targets = links.map((link) => link.getAttribute('href') ?? '');
    expect(new Set(targets).size).toBe(3);
    for (const target of targets) {
      expect(document.getElementById(target.slice(1))?.tagName).toBe('H2');
    }

    expect(screen.getByRole('columnheader', { name: 'Metal' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Keep dry' })).toBeInTheDocument();
    // Not a policy: no date; no SEO title: the page title.
    expect(screen.queryByText(/Last updated/)).not.toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe('About us'));
  });

  it('shows nothing of unsanitised content but its harmless text', async () => {
    cmsPages([hostilePage]);
    renderApp('/pages/faq');

    await screen.findByRole('heading', { level: 1, name: 'FAQ' });
    const main = screen.getByRole('main');
    const words = within(main).getByText('Plain words');
    expect(words.getAttributeNames()).toEqual(['class']);
    words.click();

    expect(main.querySelector('script, iframe, form, input, [style], [onclick], [onerror]')).toBe(
      null,
    );
    const images = within(main).getAllByRole('img');
    expect(images).toHaveLength(1);
    expect(images[0]).toHaveAttribute(
      'src',
      'https://res.cloudinary.com/demo/image/upload/care.jpg',
    );
    expect(images[0]).toHaveAccessibleName('Care card');

    // The words of a dangerous link stay; the link does not.
    expect(main).toHaveTextContent('Click me');
    expect(within(main).queryByRole('link', { name: 'Click me' })).not.toBeInTheDocument();
    expect(within(main).queryByRole('link', { name: 'Protocol relative' })).not.toBeInTheDocument();
    expect(main).toHaveTextContent('Kept text');
    expect(window.hacked).toBeUndefined();
  });

  it('says so when a published page has no text yet', async () => {
    cmsPages([{ ...aboutUs, bodyHtml: '' }]);
    renderApp('/pages/about-us');
    expect(await screen.findByText('This page has no content yet.')).toBeInTheDocument();
  });

  it('answers a page that is not published with the 404 page', async () => {
    cmsPages();
    renderApp('/pages/size-guide');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Page not found' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/');
    expect(pageRequests()).toEqual(['/cms/pages/size-guide']);
  });

  it('does not ask the API for something that cannot be a page slug', async () => {
    cmsPages();
    renderApp('/pages/about_us!');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Page not found' }),
    ).toBeInTheDocument();
    expect(pageRequests()).toEqual([]);
  });

  it('finds a page whatever the case of the slug in the address', async () => {
    cmsPages();
    renderApp('/pages/About-Us');
    expect(await screen.findByRole('heading', { level: 1, name: 'About us' })).toBeInTheDocument();
    expect(pageRequests()).toEqual(['/cms/pages/about-us']);
  });

  it('shows a retryable error with the request reference when the page cannot be loaded', async () => {
    let fail = true;
    server.use(
      http.get(`${API}/cms/pages/:slug`, () =>
        fail
          ? HttpResponse.json(errorEnvelope('INTERNAL_ERROR', 'Something went wrong.'), {
              status: 500,
            })
          : HttpResponse.json(envelope(shippingPolicy)),
      ),
    );
    const { user } = renderApp('/pages/shipping-policy');
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not load this page.');
    expect(screen.getByText('Reference: req_test_error')).toBeInTheDocument();

    fail = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Shipping policy' }),
    ).toBeInTheDocument();
  });

  it('shows a placeholder while the page loads', async () => {
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.get(`${API}/cms/pages/:slug`, async () => {
        await held;
        return HttpResponse.json(envelope(shippingPolicy));
      }),
    );
    renderApp('/pages/shipping-policy');
    expect(await screen.findByRole('status', { name: 'Loading page' })).toBeInTheDocument();
    release();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Shipping policy' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('status', { name: 'Loading page' })).not.toBeInTheDocument();
  });

  it('links the policy pages from the footer of every page', async () => {
    cmsPages();
    const { user, location } = renderApp('/c/earrings');
    const footer = await screen.findByRole('contentinfo');
    const expected: [string, string, string][] = [
      ['Help', 'Shipping policy', '/pages/shipping-policy'],
      ['Help', 'Cancellation & refund policy', '/pages/cancellation-refund-policy'],
      ['Help', 'FAQ', '/pages/faq'],
      ['Help', 'Size guide', '/pages/size-guide'],
      ['Help', 'Jewellery care', '/pages/jewellery-care'],
      ['Help', 'Track order', '/account/orders'],
      ['About', 'About us', '/pages/about-us'],
      ['About', 'Contact us', '/pages/contact-us'],
      ['Legal', 'Privacy policy', '/pages/privacy-policy'],
      ['Legal', 'Terms & conditions', '/pages/terms-and-conditions'],
      ['Legal', 'Grievance redressal', '/pages/grievance-redressal'],
    ];
    for (const [group, name, href] of expected) {
      const nav = within(footer).getByRole('navigation', { name: group });
      expect(within(nav).getByRole('link', { name })).toHaveAttribute('href', href);
    }

    await user.click(within(footer).getByRole('link', { name: 'Shipping policy' }));
    expect(location()).toBe('/pages/shipping-policy');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Shipping policy' }),
    ).toBeInTheDocument();
  });
});
