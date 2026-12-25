import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { aboutUs, cmsPages, faqPage, hostilePage, shippingPolicy } from '../msw/content';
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

describe('FAQ page', () => {
  const jsonLd = (): unknown[] =>
    Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map(
      (script) => JSON.parse(script.textContent ?? 'null') as unknown,
    );

  it('shows each question as a closed accordion item that opens on request', async () => {
    cmsPages([faqPage]);
    const { user } = renderApp('/pages/faq');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Frequently asked questions' }),
    ).toBeInTheDocument();
    const main = screen.getByRole('main');
    expect(within(main).getByText('Answers to what our customers ask most.')).toBeVisible();
    // The groups stay headings and make the "On this page" list.
    const contents = within(main).getByRole('navigation', { name: 'On this page' });
    expect(
      within(contents)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Orders', 'Delivery', 'Payments']);

    const questions = within(main).getAllByRole('button', { expanded: false });
    expect(questions.map((question) => question.textContent)).toEqual([
      'How do I track my order?',
      'Can I cancel an order?',
      'Do you deliver across India?',
    ]);
    expect(
      within(main).getByRole('heading', { level: 3, name: 'Can I cancel an order?' }),
    ).toBeInTheDocument();
    expect(within(main).getByText('Yes, until it has been shipped.')).not.toBeVisible();
    // Text after the last question that belongs to a new group is not part of an answer.
    expect(within(main).getByText('Online payment and cash on delivery.')).toBeVisible();

    await user.click(within(main).getByRole('button', { name: 'How do I track my order?' }));
    expect(within(main).getByRole('button', { name: 'How do I track my order?' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(within(main).getByRole('link', { name: 'your orders' })).toBeVisible();
    expect(within(main).getByRole('link', { name: 'your orders' })).toHaveAttribute(
      'href',
      '/account/orders',
    );
    expect(within(main).getByText('Yes, until it has been shipped.')).not.toBeVisible();
  });

  it('describes its questions for search engines as an FAQPage', async () => {
    cmsPages([faqPage]);
    renderApp('/pages/faq');
    await screen.findByRole('heading', { level: 1, name: 'Frequently asked questions' });
    expect(jsonLd()).toContainEqual({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'How do I track my order?',
          acceptedAnswer: { '@type': 'Answer', text: 'Open your orders and choose Track.' },
        },
        {
          '@type': 'Question',
          name: 'Can I cancel an order?',
          acceptedAnswer: { '@type': 'Answer', text: 'Yes, until it has been shipped.' },
        },
        {
          '@type': 'Question',
          name: 'Do you deliver across India?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Most pincodes Check yours on a product page',
          },
        },
      ],
    });
  });

  it('reads the page with the slug "faq" as an FAQ while its type is still the default', async () => {
    cmsPages([{ ...faqPage, pageType: 'GENERIC' }]);
    renderApp('/pages/faq');
    expect(
      await screen.findByRole('button', { name: 'Can I cancel an order?', expanded: false }),
    ).toBeInTheDocument();
  });

  it('keeps questions as plain headings on any other page', async () => {
    cmsPages([{ ...faqPage, slug: 'about-us', pageType: 'GENERIC' }]);
    renderApp('/pages/about-us');
    const main = await screen.findByRole('main');
    expect(
      await within(main).findByRole('heading', { level: 3, name: 'Can I cancel an order?' }),
    ).toBeInTheDocument();
    expect(within(main).queryByRole('button', { name: 'Can I cancel an order?' })).toBeNull();
    expect(within(main).getByText('Yes, until it has been shipped.')).toBeVisible();
    expect(jsonLd().some((node) => (node as { '@type'?: string })['@type'] === 'FAQPage')).toBe(
      false,
    );
  });
});
