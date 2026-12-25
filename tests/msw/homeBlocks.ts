/**
 * Homepage blocks and banners per placement for the home tests. The shapes follow ecommerce-api
 * `cms.service.ts`: `home()` answers `{ sections: [{ key, type, title, content }] }` in the
 * admin's order; `publicBanners` (`toPublicBanner`) answers the live banners of a placement with
 * `meta.totalItems`.
 */
import type { Banner, BannerPlacement, CmsHomeSection } from '@/features/cms';

import { envelope, errorEnvelope } from './fixtures';
import { API, http, HttpResponse, requests, server } from './server';

const seen = (request: Request): URL => {
  const url = new URL(request.url);
  url.searchParams.sort();
  requests.push(`${url.pathname.replace(/^\/api\/v1/, '')}${url.search}`);
  return url;
};

export function section(
  type: string,
  key: string,
  content: Record<string, unknown> = {},
): CmsHomeSection {
  return {
    key,
    type,
    title: typeof content.title === 'string' ? content.title : null,
    content,
  };
}

/** Registers `GET /cms/home` with these sections. */
export function homeBlocks(sections: CmsHomeSection[]) {
  server.use(
    http.get(`${API}/cms/home`, ({ request }) => {
      seen(request);
      return HttpResponse.json(envelope({ sections }));
    }),
  );
}

/** Registers a failing `GET /cms/home`. */
export function homeBlocksFail() {
  server.use(
    http.get(`${API}/cms/home`, ({ request }) => {
      seen(request);
      return HttpResponse.json(errorEnvelope('INTERNAL_ERROR', 'Something went wrong.'), {
        status: 500,
      });
    }),
  );
}

export function banner(
  placement: BannerPlacement,
  id: string,
  overrides: Partial<Banner> = {},
): Banner {
  return {
    id,
    placement,
    title: null,
    subtitle: null,
    image: {
      desktopUrl: `https://res.cloudinary.com/demo/image/upload/${id}.jpg`,
      mobileUrl: null,
      altText: `Banner ${id}`,
    },
    ctaLabel: null,
    ctaHref: null,
    sortOrder: 0,
    ...overrides,
  };
}

/**
 * Registers `GET /banners`: the banners of the asked placement (and category, for
 * `CATEGORY_TOP`), as the API filters them. `byCategory` maps a category id to its banners.
 */
export function placementBanners(
  byPlacement: Partial<Record<BannerPlacement, Banner[]>>,
  byCategory: Record<string, Banner[]> = {},
) {
  server.use(
    http.get(`${API}/banners`, ({ request }) => {
      const url = seen(request);
      const placement = url.searchParams.get('placement') as BannerPlacement | null;
      const categoryId = url.searchParams.get('categoryId');
      const list =
        categoryId !== null
          ? (byCategory[categoryId] ?? []).filter((item) => item.placement === placement)
          : placement === null
            ? Object.values(byPlacement).flat()
            : (byPlacement[placement] ?? []);
      return HttpResponse.json(envelope(list, { totalItems: list.length }));
    }),
  );
}
