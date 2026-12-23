/**
 * The signed-in customer's cart and wishlist for tests: a small stateful stand-in for the API's
 * cart, shaped like `cart.mapper.ts` / `wishlist.mapper.ts` in ecommerce-api. Use it together
 * with `signedIn()`.
 */
import type { Cart, CartItem } from '@/features/cart';
import type { WishlistItem } from '@/features/wishlist';
import { multiplyMoney, sumMoney } from '@/lib/money';

import { envelope, VARIANT_1, VARIANT_2, variantCatalogue } from './fixtures';
import { API, http, HttpResponse, record, requests, server } from './server';

export function cartItem(variantId: string, quantity: number, extra: Partial<CartItem> = {}) {
  const product = variantCatalogue.find((p) => p.matchedVariants[0]?.variantId === variantId);
  const variant = product?.matchedVariants[0];
  if (product === undefined || variant === undefined) throw new Error(`no fixture: ${variantId}`);
  const lineNet = multiplyMoney(variant.unitPrice, quantity) ?? '0.00';
  const item: CartItem = {
    id: `ci-${variantId.slice(0, 1)}`,
    variantId,
    productId: product.id,
    productSlug: product.slug,
    productName: product.name,
    variantName: variant.variantName,
    sku: variant.sku,
    image: null,
    quantity,
    mrp: variant.mrp,
    unitPrice: variant.unitPrice,
    lineBase: lineNet,
    promotion: null,
    couponDiscount: '0.00',
    lineNet,
    availability: variant.availability as CartItem['availability'],
    issues: [],
    ...extra,
  };
  return item;
}

export function cartOf(items: CartItem[], extra: Partial<Cart> = {}): Cart {
  const subtotal = sumMoney(items.map((item) => item.lineNet)) ?? '0.00';
  const discount = extra.coupon?.discount ?? '0.00';
  const total = (Number(subtotal) - Number(discount)).toFixed(2);
  return {
    id: 'cart-1',
    items,
    coupon: null,
    totals: {
      subtotal,
      itemDiscountTotal: '0.00',
      couponDiscountTotal: discount,
      shippingCharge: null,
      estimatedTaxIncluded: '0.00',
      estimatedTotal: total,
      pricesIncludeTax: true,
    },
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    warnings: [],
    ...extra,
  };
}

export const savedJhumkas: WishlistItem = {
  id: 'w-1',
  productId: 'p-1',
  productSlug: 'kundan-pearl-jhumkas',
  name: 'Kundan Pearl Jhumkas',
  image: null,
  price: { min: '2249.00', max: '2249.00' },
  availability: { inStock: true, lowStock: false, isAvailable: true },
  variantId: null,
  addedAt: '2026-12-20T08:00:00.000Z',
};

export const savedRing: WishlistItem = {
  ...savedJhumkas,
  id: 'w-9',
  productId: 'p-9',
  productSlug: 'meenakari-ring',
  name: 'Meenakari Ring',
  price: { min: '799.00', max: '899.00' },
};

const seen = (request: Request): void => {
  const url = new URL(request.url);
  requests.push(`${url.pathname.replace(/^\/api\/v1/, '')}${url.search}`);
};

const invalid = (code: string, field: string, message: string, top = 'VALIDATION_ERROR') =>
  HttpResponse.json(
    {
      success: false,
      error: { code: top, message, details: [{ field, code, message }] },
      requestId: 'req_test_error',
    },
    { status: 422 },
  );

/** Registers the cart and wishlist endpoints. Returns a view of the mock's state. */
export function shop(options: { cart?: CartItem[]; wishlist?: WishlistItem[] } = {}) {
  let items = options.cart ?? [];
  let coupon: Cart['coupon'] = null;
  let wishlist = options.wishlist ?? [];
  const cart = (extra: Partial<Cart> = {}): Cart => cartOf(items, { coupon, ...extra });
  const upsert = (variantId: string, quantity: number, mode: 'add' | 'max'): void => {
    const existing = items.find((item) => item.variantId === variantId);
    const wanted =
      existing === undefined
        ? quantity
        : mode === 'add'
          ? existing.quantity + quantity
          : Math.max(existing.quantity, quantity);
    const next = cartItem(variantId, wanted);
    items =
      existing === undefined
        ? [...items, next]
        : items.map((item) => (item === existing ? next : item));
  };

  server.use(
    http.get(`${API}/cart`, ({ request }) => {
      seen(request);
      return HttpResponse.json(envelope(cart()));
    }),
    http.post(`${API}/cart/items`, async ({ request }) => {
      const body = (await record(request)) as { variantId: string; quantity: number };
      upsert(body.variantId, body.quantity, 'add');
      return HttpResponse.json(envelope(cart()), { status: 201 });
    }),
    http.patch(`${API}/cart/items/:itemId`, async ({ request, params }) => {
      const body = (await record(request)) as { quantity: number };
      const item = items.find((i) => i.id === params.itemId);
      if (item === undefined) return new HttpResponse(null, { status: 404 });
      if (body.quantity > item.availability.maxPurchasable) {
        return invalid(
          'INSUFFICIENT_STOCK',
          'quantity',
          `Only ${item.availability.maxPurchasable} left of this item.`,
          'INSUFFICIENT_STOCK',
        );
      }
      items = items.map((i) => (i === item ? cartItem(i.variantId, body.quantity) : i));
      return HttpResponse.json(envelope(cart()));
    }),
    http.delete(`${API}/cart/items/:itemId`, async ({ request, params }) => {
      await record(request);
      items = items.filter((i) => i.id !== params.itemId);
      return HttpResponse.json(envelope(cart()));
    }),
    http.post(`${API}/cart/merge`, async ({ request }) => {
      const body = (await record(request)) as { items: { variantId: string; quantity: number }[] };
      for (const line of body.items) upsert(line.variantId, line.quantity, 'max');
      return HttpResponse.json(envelope(cart()));
    }),
    http.post(`${API}/cart/coupon`, async ({ request }) => {
      const body = (await record(request)) as { code: string };
      if (body.code.toUpperCase() !== 'FESTIVE100') {
        return invalid('NOT_FOUND', 'code', 'This coupon code is not valid.', 'COUPON_INVALID');
      }
      coupon = { code: 'FESTIVE100', discount: '100.00', description: '₹100 off your order' };
      return HttpResponse.json(envelope(cart()));
    }),
    http.delete(`${API}/cart/coupon`, async ({ request }) => {
      await record(request);
      coupon = null;
      return HttpResponse.json(envelope(cart()));
    }),
    http.get(`${API}/wishlist`, ({ request }) => {
      seen(request);
      return HttpResponse.json(envelope(wishlist));
    }),
    http.post(`${API}/wishlist/items`, async ({ request }) => {
      const body = (await record(request)) as { productId: string };
      const created = { ...savedJhumkas, id: 'w-new', productId: body.productId };
      wishlist = [...wishlist, created];
      return HttpResponse.json(envelope(created), { status: 201 });
    }),
    http.delete(`${API}/wishlist/items/:itemId`, async ({ request, params }) => {
      await record(request);
      wishlist = wishlist.filter((w) => w.id !== params.itemId);
      return HttpResponse.json(envelope({ id: params.itemId, deleted: true }));
    }),
    http.post(`${API}/wishlist/items/:itemId/move-to-cart`, async ({ request, params }) => {
      await record(request);
      const saved = wishlist.find((w) => w.id === params.itemId);
      if (saved === undefined) return new HttpResponse(null, { status: 404 });
      if (saved.productId === 'p-9') {
        return invalid(
          'VARIANT_REQUIRED',
          'variantId',
          'Choose a variant before moving this item to the cart.',
        );
      }
      upsert(VARIANT_1, 1, 'add');
      wishlist = wishlist.filter((w) => w !== saved);
      return HttpResponse.json(envelope({ cart: cart(), wishlistItemRemoved: true }));
    }),
  );

  return { items: () => items, wishlist: () => wishlist };
}

export { VARIANT_1, VARIANT_2 };
