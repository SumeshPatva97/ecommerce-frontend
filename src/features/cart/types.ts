import type { Money } from '@/types/api';

export type AvailabilityStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';

export type LineIssueCode =
  | 'OUT_OF_STOCK'
  | 'QUANTITY_REDUCED'
  | 'PRICE_CHANGED'
  | 'VARIANT_UNAVAILABLE'
  | 'PRODUCT_UNAVAILABLE';

/** One line of the server cart (ecommerce-api `cart.mapper.ts`). */
export type CartItem = {
  id: string;
  variantId: string;
  productId: string;
  productSlug: string;
  productName: string;
  variantName: string;
  sku: string;
  image: { thumbUrl: string; altText: string | null } | null;
  quantity: number;
  mrp: Money;
  unitPrice: Money;
  lineBase: Money;
  promotion: { id: string; label: string; discount: Money } | null;
  couponDiscount: Money;
  lineNet: Money;
  availability: { status: AvailabilityStatus; maxPurchasable: number };
  issues: { code: LineIssueCode; meta?: Record<string, unknown> }[];
};

export type CartTotals = {
  subtotal: Money;
  itemDiscountTotal: Money;
  couponDiscountTotal: Money;
  /** Always null in the cart: delivery is priced at checkout, where the address is known. */
  shippingCharge: null;
  estimatedTaxIncluded: Money;
  estimatedTotal: Money;
  pricesIncludeTax: boolean;
};

/** Every cart endpoint answers with this. */
export type Cart = {
  id: string;
  items: CartItem[];
  coupon: { code: string; discount: Money; description: string | null } | null;
  totals: CartTotals;
  itemCount: number;
  warnings: { code: string; meta?: Record<string, unknown> }[];
};

/** A variant looked up for the guest cart (`GET /products?variantIds=`). */
export type MatchedVariant = {
  variantId: string;
  sku: string;
  variantName: string;
  mrp: Money;
  unitPrice: Money;
  availability: { status: AvailabilityStatus; maxPurchasable: number };
};

export type GuestCartProduct = {
  slug: string;
  name: string;
  primaryImage: { url: string; altText: string | null } | null;
  matchedVariants?: MatchedVariant[];
};

/** `UNKNOWN` = a guest line whose variant the catalogue no longer returns. */
export type LineProblem = LineIssueCode | 'UNKNOWN';

/** A cart line as the screens show it, whichever cart it comes from. */
export type CartLineView = {
  /** Server cart: the item id. Guest cart: the variant id. */
  key: string;
  variantId: string;
  productSlug: string | null;
  productName: string;
  variantName: string | null;
  sku: string | null;
  imageUrl: string | null;
  imageAlt: string | null;
  quantity: number;
  unitPrice: Money | null;
  mrp: Money | null;
  /** Server cart: the API's net amount of the line. Guest cart: unit price × quantity. */
  lineTotal: Money | null;
  promotionLabel: string | null;
  /** The most this line may hold; 0 when it cannot be bought at all. */
  maxPurchasable: number;
  problems: LineProblem[];
};

/** Problems that keep the whole cart from being checked out. */
export const BLOCKING: readonly LineProblem[] = [
  'OUT_OF_STOCK',
  'VARIANT_UNAVAILABLE',
  'PRODUCT_UNAVAILABLE',
  'UNKNOWN',
];
