/**
 * Checkout and orders for tests: stand-ins shaped like ecommerce-api's `checkout.quote.ts`,
 * `checkout.service.ts`, `orders.mapper.ts` and `shipping.methods.ts`. Use with `signedIn()`
 * and `shop()`.
 */
import type { CheckoutSummary, ShippingMethod } from '@/features/checkout';
import type { OrderDetail, OrderListItem } from '@/features/orders';

import { envelope, pageMeta } from './fixtures';
import { API, http, HttpResponse, record, requests, server } from './server';
import { homeAddress, workAddress } from './session';

export const ADDRESS_1 = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
export const ADDRESS_2 = 'aaaaaaaa-2222-4222-8222-aaaaaaaaaaaa';
export const METHOD_STANDARD = 'bbbbbbbb-1111-4111-8111-bbbbbbbbbbbb';
export const METHOD_EXPRESS = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';
export const ORDER_NUMBER = 'ORD-202612-00042';
export const QUOTE_HASH = `sha256:${'a'.repeat(64)}`;
export const QUOTE_HASH_2 = `sha256:${'b'.repeat(64)}`;

/** The address book with ids the API would issue (the checkout draft only keeps UUIDs). */
export const addressBook = [
  { ...homeAddress, id: ADDRESS_1 },
  { ...workAddress, id: ADDRESS_2 },
];

export const shippingMethods: ShippingMethod[] = [
  {
    id: METHOD_STANDARD,
    code: 'STANDARD',
    name: 'Standard delivery',
    description: null,
    charge: '79.00',
    freeAbove: '999.00',
    estimatedDays: { min: 3, max: 5 },
    codAvailable: true,
    quote: { charge: '79.00', discount: '79.00', payable: '0.00', isFree: true },
  },
  {
    id: METHOD_EXPRESS,
    code: 'EXPRESS',
    name: 'Express delivery',
    description: 'Dispatched the same day',
    charge: '149.00',
    freeAbove: null,
    estimatedDays: { min: 1, max: 2 },
    codAvailable: false,
    quote: { charge: '149.00', discount: '0.00', payable: '149.00', isFree: false },
  },
];

export function summaryOf(overrides: Partial<CheckoutSummary> = {}): CheckoutSummary {
  return {
    quoteHash: QUOTE_HASH,
    quotedAt: '2026-12-23T10:00:00.000Z',
    pricesIncludeTax: true,
    placeOfSupply: { stateCode: '27', stateName: 'Maharashtra' },
    lines: [
      {
        cartItemId: 'ci-1',
        variantId: '11111111-1111-4111-8111-111111111111',
        sku: 'DEMO-JHU-001',
        productName: 'Kundan Pearl Jhumkas',
        variantName: 'Default',
        quantity: 1,
        mrp: '2499.00',
        unitPrice: '2249.00',
        lineBase: '2249.00',
        promotion: null,
        couponAllocation: '0.00',
        netLineValue: '2249.00',
        lineTotal: '2249.00',
      },
    ],
    coupon: null,
    shipping: {
      methodId: METHOD_STANDARD,
      methodName: 'Standard delivery',
      charge: '79.00',
      discount: '79.00',
      estimatedDelivery: { minDays: 3, maxDays: 5 },
    },
    totals: {
      subtotal: '2249.00',
      itemDiscountTotal: '0.00',
      couponDiscountTotal: '0.00',
      shippingCharge: '79.00',
      shippingDiscount: '79.00',
      taxTotal: '65.50',
      roundOff: '0.00',
      grandTotal: '2249.00',
      youSave: '329.00',
    },
    paymentMethods: [
      { method: 'ONLINE', available: true },
      { method: 'COD', available: true },
    ],
    issues: [],
    ...overrides,
  };
}

export function orderOf(overrides: Partial<OrderDetail> = {}): OrderDetail {
  return {
    orderNumber: ORDER_NUMBER,
    status: 'CONFIRMED',
    paymentMethod: 'COD',
    paymentStatus: 'PENDING',
    placedAt: '2026-12-23T10:05:00.000Z',
    confirmedAt: '2026-12-23T10:05:00.000Z',
    shippedAt: null,
    deliveredAt: null,
    cancelledAt: null,
    couponCode: null,
    shippingMethod: 'Standard delivery',
    customerNote: null,
    billingAddress: { fullName: 'Asha Rao', line1: '12 MG Road', city: 'Pune', pincode: '411001' },
    shippingAddress: {
      fullName: 'Asha Rao',
      phone: '+919876543210',
      line1: '12 MG Road',
      line2: 'Camp',
      city: 'Pune',
      stateName: 'Maharashtra',
      pincode: '411001',
    },
    items: [
      {
        id: 'oi-1',
        lineNo: 1,
        productId: 'p-1',
        productName: 'Kundan Pearl Jhumkas',
        variantName: 'Default',
        sku: 'DEMO-JHU-001',
        imageUrl: null,
        quantity: 1,
        unitPrice: '2249.00',
        lineTotal: '2249.00',
        quantityCancelled: 0,
        quantityRefunded: 0,
      },
    ],
    totals: {
      subtotal: '2249.00',
      itemDiscountTotal: '0.00',
      couponDiscountTotal: '0.00',
      shippingCharge: '79.00',
      shippingDiscount: '79.00',
      codCharge: '0.00',
      taxTotal: '65.50',
      roundOff: '0.00',
      grandTotal: '2249.00',
      refundedTotal: '0.00',
      pricesIncludeTax: true,
    },
    statusHistory: [{ status: 'CONFIRMED', at: '2026-12-23T10:05:00.000Z', note: null }],
    payments: [],
    shipments: [],
    invoices: [],
    refunds: [],
    actions: {
      canCancel: true,
      canRequestCancellation: false,
      canRetryPayment: false,
      reviewableProductIds: [],
    },
    ...overrides,
  };
}

export const listItemOf = (order: OrderDetail): OrderListItem => ({
  orderNumber: order.orderNumber,
  status: order.status,
  paymentStatus: order.paymentStatus,
  placedAt: order.placedAt,
  grandTotal: order.totals.grandTotal,
  itemCount: order.items.length,
  thumbnails: [],
  actions: {
    canCancel: order.actions.canCancel,
    canRequestCancellation: order.actions.canRequestCancellation,
  },
});

const seen = (request: Request): void => {
  const url = new URL(request.url);
  requests.push(`${url.pathname.replace(/^\/api\/v1/, '')}${url.search}`);
};

export const refusal = (status: number, code: string, message: string, detailCode?: string) =>
  HttpResponse.json(
    {
      success: false,
      error: {
        code,
        message,
        ...(detailCode === undefined ? {} : { details: [{ code: detailCode, message }] }),
      },
      requestId: 'req_test_error',
    },
    { status },
  );

type Options = {
  summary?: CheckoutSummary;
  /** Orders the customer already has. */
  orders?: OrderDetail[];
  serviceable?: boolean;
};

/** Registers shipping methods, the checkout and the customer's orders. */
export function checkout(options: Options = {}) {
  let orders = options.orders ?? [];
  const summary = options.summary ?? summaryOf();
  const find = (orderNumber: unknown) => orders.find((o) => o.orderNumber === orderNumber);

  server.use(
    http.get(`${API}/shipping/methods`, ({ request }) => {
      seen(request);
      const pincode = new URL(request.url).searchParams.get('pincode');
      return options.serviceable === false
        ? HttpResponse.json(envelope([], { totalItems: 0, pincode, serviceable: false }))
        : HttpResponse.json(
            envelope(shippingMethods, { totalItems: 2, pincode, serviceable: true }),
          );
    }),
    http.post(`${API}/checkout/summary`, async ({ request }) => {
      await record(request);
      return HttpResponse.json(envelope(summary));
    }),
    http.post(`${API}/checkout/orders`, async ({ request }) => {
      const body = (await record(request)) as { paymentMethod: 'ONLINE' | 'COD' };
      const online = body.paymentMethod === 'ONLINE';
      const placed = orderOf({
        paymentMethod: body.paymentMethod,
        status: online ? 'PENDING_PAYMENT' : 'CONFIRMED',
        actions: {
          canCancel: !online,
          canRequestCancellation: false,
          canRetryPayment: online,
          reviewableProductIds: [],
        },
      });
      orders = [placed, ...orders];
      return HttpResponse.json(
        envelope({
          order: {
            id: 'o-1',
            orderNumber: placed.orderNumber,
            status: placed.status,
            paymentMethod: body.paymentMethod,
            paymentStatus: 'PENDING',
            placedAt: placed.placedAt,
            grandTotal: summary.totals.grandTotal,
            currency: 'INR',
            reservationExpiresAt: online ? '2026-12-23T10:20:00.000Z' : null,
          },
          payment: online
            ? {
                paymentId: 'pay-1',
                provider: 'mock',
                providerOrderId: 'mock_order_0123456789abcdef_224900',
                amount: summary.totals.grandTotal,
                currency: 'INR',
                clientPayload: {
                  keyId: 'mock_key',
                  orderRef: 'mock_order_0123456789abcdef_224900',
                  prefill: { name: 'Asha Rao', email: 'asha@example.com', contact: null },
                },
              }
            : null,
        }),
        { status: 201 },
      );
    }),
    http.get(`${API}/me/orders`, ({ request }) => {
      seen(request);
      const page = Number(new URL(request.url).searchParams.get('page') ?? '1');
      const slice = orders.slice((page - 1) * 10, page * 10).map(listItemOf);
      return HttpResponse.json(envelope(slice, pageMeta(page, 10, orders.length)));
    }),
    http.get(`${API}/me/orders/:orderNumber`, ({ request, params }) => {
      seen(request);
      const order = find(params.orderNumber);
      return order === undefined
        ? refusal(404, 'NOT_FOUND', 'Order not found.')
        : HttpResponse.json(envelope(order));
    }),
    http.post(`${API}/me/orders/:orderNumber/cancel`, async ({ request, params }) => {
      await record(request);
      const order = find(params.orderNumber);
      if (order === undefined) return refusal(404, 'NOT_FOUND', 'Order not found.');
      const cancelled: OrderDetail = {
        ...order,
        status: 'CANCELLED',
        actions: { ...order.actions, canCancel: false, canRequestCancellation: false },
      };
      orders = orders.map((o) => (o === order ? cancelled : o));
      return HttpResponse.json(
        envelope({
          orderNumber: order.orderNumber,
          previousStatus: order.status,
          status: 'CANCELLED',
        }),
      );
    }),
    http.get(`${API}/me/orders/:orderNumber/tracking`, ({ request, params }) => {
      seen(request);
      const order = find(params.orderNumber);
      return HttpResponse.json(
        envelope({
          orderNumber: params.orderNumber,
          orderStatus: order?.status ?? 'SHIPPED',
          shipments: (order?.shipments ?? []).map((shipment) => ({
            ...shipment,
            estimatedDelivery: null,
            events: [
              {
                status: 'IN_TRANSIT',
                location: 'Pune Hub',
                at: '2026-12-24T06:30:00.000Z',
                description: 'Arrived at the sorting centre',
              },
            ],
          })),
        }),
      );
    }),
    http.get(`${API}/me/orders/:orderNumber/invoice`, async ({ request }) => {
      seen(request);
      await record(request);
      return new HttpResponse(new Blob(['%PDF-1.7 test'], { type: 'application/pdf' }), {
        headers: { 'Content-Type': 'application/pdf' },
      });
    }),
    http.post(`${API}/me/orders/:orderNumber/retry-payment`, async ({ request }) => {
      await record(request);
      return HttpResponse.json(envelope({ payment: null }));
    }),
  );

  return {
    orders: () => orders,
    /** What the gateway's server-side notice would do. */
    setStatus(orderNumber: string, status: OrderDetail['status']): void {
      orders = orders.map((o) => (o.orderNumber === orderNumber ? { ...o, status } : o));
    },
  };
}
