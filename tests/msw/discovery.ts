/**
 * Recently viewed products and search suggestions for tests: stand-ins shaped like
 * ecommerce-api's `recently-viewed.service.ts` and `catalog.service.ts` (autocomplete).
 */
import type { ProductCardDto } from '@/features/products';
import type { Autocomplete } from '@/features/search';

import { card, envelope, errorEnvelope, pageMeta } from './fixtures';
import { API, http, HttpResponse, record, requests, server } from './server';

/** Product ids are UUIDs in the API; the browser's list refuses anything else it finds. */
export const JHUMKAS = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const STUDS = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
export const NECKLACE = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
/** A product the catalogue does not show (any more). */
export const WITHDRAWN = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

export const catalogue: ProductCardDto[] = [
  card({ id: JHUMKAS }),
  card({ id: STUDS, slug: 'classic-pearl-studs', name: 'Classic Pearl Studs' }),
  card({ id: NECKLACE, slug: 'temple-coin-necklace', name: 'Temple Coin Necklace' }),
];

type View = { productId: string; viewedAt: string };

const seen = (request: Request): URL => {
  const url = new URL(request.url);
  url.searchParams.sort();
  requests.push(`${url.pathname.replace(/^\/api\/v1/, '')}${url.search}`);
  return url;
};

/** The API's own checks (`me-addresses.schemas.ts`, `catalog.schemas.ts`), so a malformed
 *  request fails the test instead of passing unnoticed. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
const hasOnly = (value: object, keys: string[]): boolean =>
  Object.keys(value).every((key) => keys.includes(key));
const invalid = () =>
  HttpResponse.json(errorEnvelope('VALIDATION_ERROR', 'Invalid request.'), { status: 422 });

const authed = (request: Request): boolean =>
  (request.headers.get('authorization') ?? '').startsWith('Bearer access-');
const unauthenticated = () =>
  HttpResponse.json(errorEnvelope('UNAUTHENTICATED', 'Please sign in to continue.'), {
    status: 401,
  });

/**
 * Registers `GET /products?ids=` (what a guest's list is shown from) and the customer's
 * `/me/recently-viewed` endpoints, which insist on the bearer token. `views` is what the account
 * already holds. Returns a view of the mock's state.
 */
export function recentlyViewed(options: { views?: View[] } = {}) {
  let views = [...(options.views ?? [])];
  const known = (productId: string): boolean => catalogue.some((p) => p.id === productId);
  const upsert = (productId: string, viewedAt: string, onlyIfNewer: boolean): void => {
    const existing = views.find((view) => view.productId === productId);
    if (existing !== undefined && onlyIfNewer && existing.viewedAt >= viewedAt) return;
    views = [{ productId, viewedAt }, ...views.filter((view) => view !== existing)]
      .sort((a, b) => b.viewedAt.localeCompare(a.viewedAt))
      .slice(0, 20);
  };
  const list = () =>
    views.flatMap((view) => {
      const product = catalogue.find((p) => p.id === view.productId);
      return product === undefined ? [] : [{ ...product, viewedAt: view.viewedAt }];
    });

  server.use(
    http.get(`${API}/products`, ({ request }) => {
      const ids = new URL(request.url).searchParams.get('ids');
      // Every other listing request is the default handler's.
      if (ids === null) return undefined;
      const url = seen(request);
      const wanted = ids.split(',');
      if (wanted.length > 100 || !wanted.every((id) => UUID.test(id))) return invalid();
      // In the order of the ids (R-13); a product that is not visible is left out.
      const found = wanted.flatMap((id) => catalogue.find((p) => p.id === id) ?? []);
      const limit = Number(url.searchParams.get('limit') ?? '30');
      return HttpResponse.json(
        envelope(found.slice(0, limit), pageMeta(1, limit, found.length, { sort: 'newest' })),
      );
    }),
    http.get(`${API}/me/recently-viewed`, ({ request }) => {
      seen(request);
      if (!authed(request)) return unauthenticated();
      const items = list();
      return HttpResponse.json(envelope(items, { totalItems: items.length, limit: 20 }));
    }),
    http.post(`${API}/me/recently-viewed`, async ({ request }) => {
      const body = (await record(request)) as { productId: string };
      if (!authed(request)) return unauthenticated();
      if (!hasOnly(body, ['productId']) || !UUID.test(body.productId)) return invalid();
      if (!known(body.productId)) {
        return HttpResponse.json(errorEnvelope('NOT_FOUND', 'Product not found.'), { status: 404 });
      }
      upsert(body.productId, new Date().toISOString(), false);
      return HttpResponse.json(envelope({ recorded: true }));
    }),
    http.post(`${API}/me/recently-viewed/merge`, async ({ request }) => {
      const body = (await record(request)) as { items: View[] };
      if (!authed(request)) return unauthenticated();
      const wellFormed =
        hasOnly(body, ['items']) &&
        Array.isArray(body.items) &&
        body.items.length <= 20 &&
        body.items.every(
          (item) =>
            hasOnly(item, ['productId', 'viewedAt']) &&
            UUID.test(item.productId) &&
            ISO_DATE_TIME.test(item.viewedAt),
        );
      if (!wellFormed) return invalid();
      for (const item of body.items) {
        if (known(item.productId)) upsert(item.productId, item.viewedAt, true);
      }
      const items = list();
      return HttpResponse.json(envelope(items, { totalItems: items.length }));
    }),
  );

  return { views: () => views };
}

export const noSuggestions = (query: string): Autocomplete => ({
  query,
  products: [],
  categories: [],
  brands: [],
  suggestions: [],
});

/** What the API answers for a term that matches the demo catalogue's jhumkas. */
export const jhumkaSuggestions = (query: string): Autocomplete => ({
  query,
  products: [
    {
      slug: 'kundan-pearl-jhumkas',
      name: 'Kundan Pearl Jhumkas',
      thumbUrl: null,
      price: '2249.00',
    },
    {
      slug: 'silver-temple-jhumka',
      name: 'Silver Temple Jhumka',
      thumbUrl: 'https://img.test/temple-jhumka.jpg',
      price: null,
    },
  ],
  categories: [{ slug: 'jhumkas', name: 'Jhumkas' }],
  brands: [{ slug: 'jhumka-house', name: 'Jhumka House' }],
  // Empty in the API until it has a search-term store.
  suggestions: [],
});

/**
 * Registers `GET /search/autocomplete`. By default a term containing "jh" finds the jhumkas and
 * anything else finds nothing; `answer` replaces that, `delayMs` holds an answer back (per term
 * when it is a function).
 */
export function autocomplete(
  options: {
    answer?: (query: string) => Autocomplete | Response;
    delayMs?: number | ((query: string) => number);
  } = {},
) {
  const answer =
    options.answer ??
    ((query: string) =>
      query.toLowerCase().includes('jh') ? jhumkaSuggestions(query) : noSuggestions(query));
  server.use(
    http.get(`${API}/search/autocomplete`, async ({ request }) => {
      const url = seen(request);
      const query = (url.searchParams.get('q') ?? '').trim();
      // `AutocompleteQuery`: 2 to 100 characters after trimming.
      if (query.length < 2 || query.length > 100) return invalid();
      const delay =
        typeof options.delayMs === 'function' ? options.delayMs(query) : (options.delayMs ?? 0);
      if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
      const result = answer(query);
      return result instanceof Response ? result : HttpResponse.json(envelope(result));
    }),
  );
}
