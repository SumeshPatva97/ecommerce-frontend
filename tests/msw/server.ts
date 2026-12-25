import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import {
  cards,
  categoryTree,
  earrings,
  envelope,
  errorEnvelope,
  facets,
  festivePicks,
  pageMeta,
  settings,
  simpleProduct,
  variableProduct,
  variantCatalogue,
} from './fixtures';

const API = '*/api/v1';

/** Every request the handlers saw, as "path?query" with the parameters sorted by name. */
export const requests: string[] = [];
/** Every request that changes something: method, path and the JSON body that was sent. */
export const calls: { method: string; path: string; body: unknown; headers: Headers }[] = [];
export function resetRequests(): void {
  requests.length = 0;
  calls.length = 0;
}

/** Records a changing request for the test to assert on; returns its body. */
export async function record(request: Request): Promise<unknown> {
  const url = new URL(request.url);
  const body: unknown = await request
    .clone()
    .json()
    .catch(() => undefined);
  calls.push({
    method: request.method,
    path: url.pathname.replace(/^\/api\/v1/, ''),
    body,
    headers: request.headers,
  });
  return body;
}

export const callsTo = (method: string, path: string) =>
  calls.filter((call) => call.method === method && call.path === path);

function seen(request: Request): URL {
  const url = new URL(request.url);
  url.searchParams.sort();
  requests.push(`${url.pathname.replace(/^\/api\/v1/, '')}${url.search}`);
  return url;
}

const notFound = () => HttpResponse.json(errorEnvelope('NOT_FOUND', 'Not found.'), { status: 404 });

/** The demo catalogue in small: three products on one page unless a test says otherwise. */
export const handlers = [
  // Nobody is signed in unless a test says so (tests/msw/session.ts).
  http.post(`${API}/auth/refresh`, async ({ request }) => {
    await record(request);
    return HttpResponse.json(errorEnvelope('UNAUTHENTICATED', 'Please sign in to continue.'), {
      status: 401,
    });
  }),
  http.get(`${API}/settings/public`, ({ request }) => {
    seen(request);
    return HttpResponse.json(envelope(settings));
  }),
  http.get(`${API}/categories`, ({ request }) => {
    seen(request);
    return HttpResponse.json(envelope(categoryTree));
  }),
  http.get(`${API}/categories/:slug`, ({ request, params }) => {
    seen(request);
    return params.slug === 'earrings' ? HttpResponse.json(envelope(earrings)) : notFound();
  }),
  http.get(`${API}/collections`, ({ request }) => {
    seen(request);
    return HttpResponse.json(envelope([festivePicks], { totalItems: 1 }));
  }),
  http.get(`${API}/collections/:slug`, ({ request, params }) => {
    seen(request);
    return params.slug === 'festive-picks' ? HttpResponse.json(envelope(festivePicks)) : notFound();
  }),
  http.get(`${API}/banners`, ({ request }) => {
    seen(request);
    return HttpResponse.json(envelope([], { totalItems: 0 }));
  }),
  // No homepage blocks unless a test says so (tests/msw/homeBlocks.ts): the fixed home layout.
  http.get(`${API}/cms/home`, ({ request }) => {
    seen(request);
    return HttpResponse.json(envelope({ sections: [] }));
  }),
  http.get(`${API}/products/facets`, ({ request }) => {
    seen(request);
    return HttpResponse.json(envelope(facets));
  }),
  http.get(`${API}/products`, ({ request }) => {
    const url = seen(request);
    const variantIds = url.searchParams.get('variantIds');
    if (variantIds !== null) {
      const wanted = variantIds.split(',');
      const found = variantCatalogue
        .map((p) => ({
          ...p,
          matchedVariants: p.matchedVariants.filter((v) => wanted.includes(v.variantId)),
        }))
        .filter((p) => p.matchedVariants.length > 0);
      return HttpResponse.json(envelope(found, pageMeta(1, 50, found.length)));
    }
    const page = Number(url.searchParams.get('page') ?? '1');
    const sort = url.searchParams.get('sort') ?? 'newest';
    return HttpResponse.json(envelope(cards, pageMeta(page, 30, cards.length, { sort })));
  }),
  http.get(`${API}/products/:slug/related`, ({ request }) => {
    seen(request);
    return HttpResponse.json(envelope([cards[1]], { totalItems: 1, limit: 8 }));
  }),
  http.get(`${API}/products/:slug/reviews`, ({ request }) => {
    seen(request);
    return HttpResponse.json(
      envelope([], pageMeta(1, 5, 0, { summary: { average: '0.00', count: 0, distribution: {} } })),
    );
  }),
  http.get(`${API}/products/:slug`, ({ request, params }) => {
    seen(request);
    if (params.slug === simpleProduct.slug) return HttpResponse.json(envelope(simpleProduct));
    if (params.slug === variableProduct.slug) return HttpResponse.json(envelope(variableProduct));
    return notFound();
  }),
  // The header search suggests nothing unless a test says so (tests/msw/discovery.ts).
  http.get(`${API}/search/autocomplete`, ({ request }) => {
    const url = seen(request);
    return HttpResponse.json(
      envelope({
        query: url.searchParams.get('q') ?? '',
        products: [],
        categories: [],
        brands: [],
        suggestions: [],
      }),
    );
  }),
  http.get(`${API}/shipping/serviceability`, ({ request }) => {
    const url = seen(request);
    return HttpResponse.json(
      envelope({
        pincode: url.searchParams.get('pincode'),
        serviceable: true,
        city: 'Pune',
        stateCode: 'MH',
        estimatedDelivery: { minDays: 3, maxDays: 6 },
        codAvailable: false,
      }),
    );
  }),
];

export const server = setupServer(...handlers);
export { http, HttpResponse, API };
