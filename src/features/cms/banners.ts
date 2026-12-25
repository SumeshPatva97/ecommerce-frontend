import type { Banner } from './types';

const SITE_PATH = /^\/(?!\/)[^\s\\]*$/;

/**
 * Where a banner may lead: a path of this site becomes a router link, an absolute https address a
 * plain link (the API allows only the storefront's own host there). Anything else — another
 * scheme, `//host`, a relative path — is no link at all: the banner is shown without one.
 */
export function bannerTarget(
  href: string | null,
): { internal: true; to: string } | { internal: false; href: string } | null {
  const value = href?.trim() ?? '';
  if (SITE_PATH.test(value)) return { internal: true, to: value };
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? { internal: false, href: url.href } : null;
  } catch {
    return null;
  }
}

/** The banner's text alternative: its alt text (required by the API), else its title. */
export const bannerAlt = (banner: Banner): string =>
  banner.image.altText?.trim() || banner.title?.trim() || '';
