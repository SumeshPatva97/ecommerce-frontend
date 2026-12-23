import type { Money, PageMeta } from '@/types/api';

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'PAYMENT_FAILED'
  | 'CONFIRMED'
  | 'PROCESSING'
  | 'PACKED'
  | 'SHIPPED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLATION_REQUESTED'
  | 'CANCELLED'
  | 'RETURN_REQUESTED'
  | 'RETURNED';

/** One row of `GET /me/orders` (ecommerce-api `orders.mapper.ts`). */
export type OrderListItem = {
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: string;
  placedAt: string;
  grandTotal: Money;
  itemCount: number;
  thumbnails: string[];
  actions: { canCancel: boolean; canRequestCancellation: boolean };
};

export type OrderListMeta = PageMeta;

/** Address as it was when the order was placed. */
export type AddressSnapshot = {
  fullName?: string;
  phone?: string;
  line1?: string;
  line2?: string | null;
  landmark?: string | null;
  city?: string;
  stateName?: string;
  stateCode?: string;
  pincode?: string;
};

export type OrderLine = {
  id: string;
  lineNo: number;
  productId: string;
  productName: string;
  variantName: string;
  sku: string;
  imageUrl: string | null;
  quantity: number;
  unitPrice: Money;
  lineTotal: Money;
  quantityCancelled: number;
  quantityRefunded: number;
};

export type OrderTotals = {
  subtotal: Money;
  itemDiscountTotal: Money;
  couponDiscountTotal: Money;
  shippingCharge: Money;
  shippingDiscount: Money;
  codCharge: Money;
  taxTotal: Money;
  roundOff: Money;
  grandTotal: Money;
  refundedTotal: Money;
  pricesIncludeTax: boolean;
};

/** `GET /me/orders/:orderNumber`. */
export type OrderDetail = {
  orderNumber: string;
  status: OrderStatus;
  paymentMethod: 'ONLINE' | 'COD';
  paymentStatus: string;
  placedAt: string;
  confirmedAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  couponCode: string | null;
  shippingMethod: string | null;
  customerNote: string | null;
  billingAddress: AddressSnapshot | null;
  shippingAddress: AddressSnapshot | null;
  items: OrderLine[];
  totals: OrderTotals;
  statusHistory: { status: OrderStatus; at: string; note: string | null }[];
  payments: { method: string; status: string; amount: Money; paidAt: string | null }[];
  shipments: {
    shipmentNumber: string;
    status: string;
    courier: string | null;
    awb: string | null;
    trackingUrl: string | null;
  }[];
  invoices: { invoiceNumber: string; type: 'TAX_INVOICE' | 'CREDIT_NOTE'; issuedAt: string }[];
  refunds: { refundNumber: string; status: string; amount: Money; method: string }[];
  actions: {
    canCancel: boolean;
    canRequestCancellation: boolean;
    canRetryPayment: boolean;
    reviewableProductIds: string[];
  };
};

/** `GET /me/orders/:orderNumber/tracking`. */
export type Tracking = {
  orderNumber: string;
  orderStatus: OrderStatus;
  shipments: {
    shipmentNumber: string;
    status: string;
    courier: string | null;
    awb: string | null;
    trackingUrl: string | null;
    events: { status: string; location: string | null; at: string; description: string | null }[];
  }[];
};

export const CANCEL_REASONS = [
  { code: 'CHANGED_MIND', label: 'I changed my mind' },
  { code: 'ORDERED_BY_MISTAKE', label: 'I ordered by mistake' },
  { code: 'FOUND_BETTER_PRICE', label: 'I found a better price' },
  { code: 'DELIVERY_TOO_LATE', label: 'Delivery takes too long' },
  { code: 'OTHER', label: 'Another reason' },
] as const;
export type CancelReason = (typeof CANCEL_REASONS)[number]['code'];

/** `POST /payments/verify`. */
export type PaymentVerification = {
  orderNumber: string;
  orderStatus: OrderStatus;
  paymentStatus: string;
  nextAction: 'SHOW_CONFIRMATION' | 'SHOW_ORDER' | 'RETRY_PAYMENT' | 'POLL_ORDER';
};

const LABELS: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'Awaiting payment',
  PAYMENT_FAILED: 'Payment failed',
  CONFIRMED: 'Confirmed',
  PROCESSING: 'Being prepared',
  PACKED: 'Packed',
  SHIPPED: 'Shipped',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Delivered',
  CANCELLATION_REQUESTED: 'Cancellation requested',
  CANCELLED: 'Cancelled',
  RETURN_REQUESTED: 'Return requested',
  RETURNED: 'Returned',
};

/** A status the storefront does not know yet is shown as the API named it, in plain words. */
export function statusLabel(status: string): string {
  return (
    (LABELS as Record<string, string | undefined>)[status] ??
    status.charAt(0) + status.slice(1).toLowerCase().replaceAll('_', ' ')
  );
}
