import type { Money } from '@/types/api';

export type PaymentMethod = 'ONLINE' | 'COD';

/** `GET /shipping/methods?pincode=&cartValue=` (ecommerce-api `shipping.methods.ts`). */
export type ShippingMethod = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  charge: Money;
  freeAbove: Money | null;
  estimatedDays: { min: number | null; max: number | null };
  codAvailable: boolean;
  /** Present when the cart value was sent: what this cart would pay. */
  quote?: { charge: Money; discount: Money; payable: Money; isFree: boolean };
};

export type ShippingMethodsMeta = {
  totalItems: number;
  pincode?: string;
  serviceable?: boolean | null;
};

/** What the customer chose so far; sent as it is to the summary and to place the order. */
export type QuoteRequest = {
  shippingAddressId: string;
  shippingMethodId?: string;
  paymentMethod: PaymentMethod;
};

export type SummaryLine = {
  cartItemId: string;
  variantId: string;
  sku: string;
  productName: string;
  variantName: string;
  quantity: number;
  mrp: Money;
  unitPrice: Money;
  lineBase: Money;
  promotion: { id: string; label: string; discount: Money } | null;
  couponAllocation: Money;
  netLineValue: Money;
  lineTotal: Money;
};

/** `POST /checkout/summary` — the binding quote (ecommerce-api `checkout.quote.ts`). */
export type CheckoutSummary = {
  /** Fingerprint of everything charged; sent back when placing the order. */
  quoteHash: string;
  quotedAt: string;
  pricesIncludeTax: boolean;
  placeOfSupply: { stateCode: string; stateName: string };
  lines: SummaryLine[];
  coupon: { code: string; applied: Money } | null;
  shipping: {
    methodId: string;
    methodName: string;
    charge: Money;
    discount: Money;
    estimatedDelivery: { minDays: number; maxDays: number } | null;
  };
  totals: {
    subtotal: Money;
    itemDiscountTotal: Money;
    couponDiscountTotal: Money;
    shippingCharge: Money;
    shippingDiscount: Money;
    codCharge?: Money;
    taxTotal: Money;
    roundOff: Money;
    grandTotal: Money;
    youSave: Money;
  };
  paymentMethods: {
    method: PaymentMethod;
    available: boolean;
    reason?: string;
    /** Largest order total for this method, when it has one. */
    maxAmount?: Money;
  }[];
  issues: { code: string }[];
};

/** What the gateway's own page needs to take a payment; never stored by the storefront. */
export type PaymentSession = {
  paymentId: string;
  provider: string;
  providerOrderId: string;
  amount: Money;
  currency: 'INR';
  clientPayload: {
    keyId: string;
    orderRef: string;
    prefill: { name: string; email: string; contact: string | null };
  };
};

/** `POST /checkout/orders` → 201. */
export type PlacedOrder = {
  order: {
    id: string;
    orderNumber: string;
    status: string;
    paymentMethod: PaymentMethod;
    paymentStatus: string;
    placedAt: string;
    grandTotal: Money;
    reservationExpiresAt: string | null;
  };
  payment: PaymentSession | null;
  warnings?: { code: string }[];
};

export type PlaceOrderInput = Required<QuoteRequest> & {
  quoteHash: string;
  customerNote?: string;
  acceptTerms: true;
};
