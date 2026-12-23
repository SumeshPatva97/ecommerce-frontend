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
} from './fixtures';

const API = '*/api/v1';

/** Every request the handlers saw, as "path?query" with the parameters sorted by name. */
export const requests: string[] = [];
export function resetRequests(): void {
  requests.length = 0;
}

function seen(request: Request): URL {
  const url = new URL(request.url);
  url.searchParams.sort();
  requests.push(`${url.pathname.replace(/^\/api\/v1/, '')}${url.search}`);
  return url;
}

const notFound = () => HttpResponse.json(errorEnvelope('NOT_FOUND', 'Not found.'), { status: 404 });

/** The demo catalogue in small: three products on one page unless a test says otherwise. */
export const handlers = [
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
  http.get(`${API}/products/facets`, ({ request }) => {
    seen(request);
    return HttpResponse.json(envelope(facets));
  }),
  http.get(`${API}/products`, ({ request }) => {
    const url = seen(request);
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
