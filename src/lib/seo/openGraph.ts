import { absoluteUrl } from './jsonLd';

/**
 * Open Graph and Twitter card tags for link previews (FR-SF-018, SEO_RENDERING_STRATEGY.md §7).
 * Like the JSON-LD builders this is a pure function of the data the page is rendered from: no
 * image the data does not have, and no price — social apps cache previews for days (§7).
 */
export type OpenGraphType = 'website' | 'product';

export type OpenGraphInput = {
  /** What the preview shows as its headline. */
  title: string;
  description?: string | null;
  /** `product` on product pages, `website` everywhere else. */
  type?: OpenGraphType;
  /** Path of the page's canonical URL, e.g. "/c/earrings": `og:url` is that canonical URL. */
  path: string;
  /** The page's own image, as the API sent it. */
  image?: string | null;
  /** The store's name from the settings: `og:site_name`. */
  siteName?: string | null;
};

/** One tag: Open Graph uses `property`, Twitter cards use `name`. */
export type MetaTag = { attribute: 'property' | 'name'; key: string; content: string };

/** The share image size of §11.2: 1200×630, padded on ivory, as JPEG for every preview crawler. */
export const SHARE_IMAGE = { width: 1200, height: 630 } as const;
const SHARE_TRANSFORM = `f_jpg,q_auto,w_${SHARE_IMAGE.width},h_${SHARE_IMAGE.height},c_pad,b_rgb:FBF8F2`;

/** `https://res.cloudinary.com/<cloud>/image/upload/[<transformation>/]<public id>` */
const CLOUDINARY_UPLOAD =
  /^(\/[^/]+\/image\/upload\/)(?:([a-z]{1,4}_[^/,]+(?:,[a-z]{1,4}_[^/,]+)*)\/)?(.+)$/;

const text = (value: string | null | undefined): string | undefined => {
  const trimmed = value?.trim();
  return trimmed === undefined || trimmed === '' ? undefined : trimmed;
};

/**
 * The address a preview crawler is given for an image: always absolute. A Cloudinary image gets
 * the share transformation of §11.2 in place of its own (the API delivers `f_auto`, which some
 * crawlers cannot read); any other http(s) address is used as it is, a site path is put on the
 * site's address, and anything else is no image.
 */
export function shareImage(raw: string | null | undefined): { url: string; sized: boolean } | null {
  const value = text(raw);
  if (value === undefined) return null;
  if (value.startsWith('/') && !value.startsWith('//')) {
    return { url: absoluteUrl(value), sized: false };
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (url.hostname === 'res.cloudinary.com') {
    const match = CLOUDINARY_UPLOAD.exec(url.pathname);
    if (match !== null) {
      url.pathname = `${match[1]}${SHARE_TRANSFORM}/${match[3]}`;
      return { url: url.href, sized: true };
    }
  }
  return { url: url.href, sized: false };
}

/** The tags of one page, in a fixed order; nothing for a value the page does not have. */
export function openGraphTags(input: OpenGraphInput): MetaTag[] {
  const og = (key: string, content: string | undefined): MetaTag[] =>
    content === undefined ? [] : [{ attribute: 'property', key: `og:${key}`, content }];
  const twitter = (key: string, content: string | undefined): MetaTag[] =>
    content === undefined ? [] : [{ attribute: 'name', key: `twitter:${key}`, content }];

  const title = text(input.title);
  const description = text(input.description);
  const image = shareImage(input.image);
  return [
    ...og('type', input.type ?? 'website'),
    ...og('title', title),
    ...og('description', description),
    ...og('url', absoluteUrl(input.path)),
    ...og('site_name', text(input.siteName)),
    ...og('locale', 'en_IN'),
    ...og('image', image?.url),
    ...(image?.sized === true
      ? [
          ...og('image:width', String(SHARE_IMAGE.width)),
          ...og('image:height', String(SHARE_IMAGE.height)),
        ]
      : []),
    // Twitter reads the og: tags for the rest; it only needs to be told to show the image large.
    ...twitter('card', image === null ? undefined : 'summary_large_image'),
  ];
}
