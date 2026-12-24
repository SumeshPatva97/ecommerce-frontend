/**
 * The customer's reviews for tests. Shapes follow ecommerce-api `reviews.service.ts`
 * (`listMine`, `create`) and its refusals; the order comes from `orders.mapper.ts`.
 */
import type { MyReview } from '@/features/reviews';

import { orderOf } from './checkout';
import { envelope, errorEnvelope, pageMeta, simpleProduct } from './fixtures';
import { API, http, HttpResponse, record, requests, server } from './server';

/** Product and order item ids are UUIDs in the API; the review page refuses anything else. */
export const PRODUCT_ID = 'cccccccc-1111-4111-8111-cccccccccccc';
export const ORDER_ITEM_ID = 'dddddddd-1111-4111-8111-dddddddddddd';
export const DELIVERED_ORDER = 'ORD-261201-00007';

const jhumkas = { id: PRODUCT_ID, name: simpleProduct.name, slug: simpleProduct.slug };

export const pendingReview: MyReview = {
  id: 'r-1',
  product: jhumkas,
  rating: 4,
  title: 'Lovely pair',
  body: 'Light to wear.\nThe pearls catch the light.',
  status: 'PENDING',
  rejectionReason: null,
  createdAt: '2026-12-20T09:30:00.000Z',
  moderatedAt: null,
};

export const publishedReview: MyReview = {
  id: 'r-2',
  product: { id: 'p-2', name: 'Classic Pearl Studs', slug: 'classic-pearl-studs' },
  rating: 5,
  title: null,
  body: 'Exactly as pictured.',
  status: 'APPROVED',
  rejectionReason: null,
  createdAt: '2026-12-10T09:30:00.000Z',
  moderatedAt: '2026-12-11T09:30:00.000Z',
};

export const rejectedReview: MyReview = {
  id: 'r-3',
  product: { id: 'p-3', name: 'Meenakari Ring', slug: 'meenakari-ring' },
  rating: 1,
  title: 'Not for me',
  body: 'Call me on my number for details.',
  status: 'REJECTED',
  rejectionReason: null,
  createdAt: '2026-12-01T09:30:00.000Z',
  moderatedAt: '2026-12-02T09:30:00.000Z',
};

/** The API's own refusals of `POST /products/:productId/reviews`. */
export const refusals = {
  notPurchased: {
    status: 403,
    code: 'FORBIDDEN',
    message: 'Only customers who received this product can review it.',
    details: [
      {
        message: 'Only customers who received this product can review it.',
        code: 'NOT_VERIFIED_PURCHASER',
      },
    ],
  },
  alreadyReviewed: {
    status: 409,
    code: 'DUPLICATE_RESOURCE',
    message: 'You have already reviewed this product.',
    details: [
      {
        field: 'productId',
        message: 'You have already reviewed this product.',
        code: 'DUPLICATE',
      },
    ],
  },
  textTooShort: {
    status: 422,
    code: 'VALIDATION_ERROR',
    message: 'Review text must be 10–2000 characters (HTML is not allowed).',
    details: [
      {
        field: 'body',
        message: 'Review text must be 10–2000 characters (HTML is not allowed).',
      },
    ],
  },
} as const;

type Refusal = (typeof refusals)[keyof typeof refusals];

type Options = {
  /** Reviews the customer already wrote, newest first. */
  mine?: MyReview[];
  /** `POST` (the shop's setting): PRE holds a new review for approval, POST publishes it. */
  moderation?: 'PRE' | 'POST';
  refuse?: Refusal;
};

const seen = (request: Request): URL => {
  const url = new URL(request.url);
  url.searchParams.sort();
  requests.push(`${url.pathname.replace(/^\/api\/v1/, '')}${url.search}`);
  return url;
};

const authed = (request: Request): boolean =>
  (request.headers.get('authorization') ?? '').startsWith('Bearer access-');

const unauthenticated = () =>
  HttpResponse.json(errorEnvelope('UNAUTHENTICATED', 'Please sign in to continue.'), {
    status: 401,
  });

/**
 * Registers the customer's reviews, the product under review (with an id shaped like the API's)
 * and one delivered order that contains it.
 */
export function reviews(options: Options = {}): void {
  let mine = options.mine ?? [];
  const delivered = orderOf({
    orderNumber: DELIVERED_ORDER,
    status: 'DELIVERED',
    deliveredAt: '2026-12-05T10:00:00.000Z',
    items: orderOf().items.map((item) => ({
      ...item,
      id: ORDER_ITEM_ID,
      productId: PRODUCT_ID,
    })),
    actions: {
      canCancel: false,
      canRequestCancellation: false,
      canRetryPayment: false,
      reviewableProductIds: [PRODUCT_ID],
    },
  });

  server.use(
    http.get(`${API}/me/reviews`, ({ request }) => {
      const url = seen(request);
      if (!authed(request)) return unauthenticated();
      const page = Number(url.searchParams.get('page') ?? '1');
      const limit = Number(url.searchParams.get('limit') ?? '25');
      return HttpResponse.json(
        envelope(mine.slice((page - 1) * limit, page * limit), pageMeta(page, limit, mine.length)),
      );
    }),
    http.post(`${API}/products/:productId/reviews`, async ({ request, params }) => {
      const body = (await record(request)) as { rating: number; title?: string; body: string };
      if (!authed(request)) return unauthenticated();
      if (options.refuse !== undefined) {
        const { status, code, message, details } = options.refuse;
        return HttpResponse.json(
          { success: false, error: { code, message, details }, requestId: 'req_test_error' },
          { status },
        );
      }
      const status = options.moderation === 'POST' ? 'APPROVED' : 'PENDING';
      mine = [
        {
          id: 'r-new',
          product: { ...jhumkas, id: String(params.productId) },
          rating: body.rating,
          title: body.title ?? null,
          body: body.body,
          status,
          rejectionReason: null,
          createdAt: '2026-12-23T10:00:00.000Z',
          moderatedAt: null,
        },
        ...mine,
      ];
      return HttpResponse.json(
        envelope({
          id: 'r-new',
          status,
          message:
            status === 'PENDING'
              ? 'Thanks! Your review will appear after moderation.'
              : 'Thanks! Your review is now published.',
        }),
        { status: 201 },
      );
    }),
    http.get(`${API}/products/${simpleProduct.slug}`, ({ request }) => {
      seen(request);
      return HttpResponse.json(envelope({ ...simpleProduct, id: PRODUCT_ID }));
    }),
    http.get(`${API}/me/orders/:orderNumber`, ({ request, params }) => {
      seen(request);
      if (!authed(request)) return unauthenticated();
      return params.orderNumber === DELIVERED_ORDER
        ? HttpResponse.json(envelope(delivered))
        : HttpResponse.json(errorEnvelope('NOT_FOUND', 'Order not found.'), { status: 404 });
    }),
  );
}
