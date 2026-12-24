/**
 * The CMS pages the footer links to. The API has no public list of pages (`GET /cms/pages/:slug`
 * only), so the footer cannot ask which pages exist: these are the slugs CUSTOMER_WEBSITE_LAYOUT
 * §19 expects, with the grouping of its footer (§6). A page shows once it is published under
 * that slug in the admin panel, and answers "Page not found" until then.
 */
export type PageLink = { label: string; to: string };

const page = (label: string, slug: string): PageLink => ({ label, to: `/pages/${slug}` });

export const HELP_PAGES: readonly PageLink[] = [
  page('Shipping policy', 'shipping-policy'),
  page('Cancellation & refund policy', 'cancellation-refund-policy'),
  page('FAQ', 'faq'),
  page('Size guide', 'size-guide'),
  page('Jewellery care', 'jewellery-care'),
];

export const ABOUT_PAGES: readonly PageLink[] = [
  page('About us', 'about-us'),
  page('Contact us', 'contact-us'),
];

export const LEGAL_PAGES: readonly PageLink[] = [
  page('Privacy policy', 'privacy-policy'),
  page('Terms & conditions', 'terms-and-conditions'),
  page('Grievance redressal', 'grievance-redressal'),
];
