import { api, apiDownload } from '@/lib/apiClient';
import type { PaymentSession } from '@/features/checkout';

import type {
  CancelReason,
  OrderDetail,
  OrderListItem,
  OrderListMeta,
  PaymentVerification,
  Tracking,
} from '../types';

export const ORDERS_PAGE_SIZE = 10;

export async function getOrders(
  page: number,
  limit = ORDERS_PAGE_SIZE,
  signal?: AbortSignal,
): Promise<{ orders: OrderListItem[]; meta: OrderListMeta | undefined }> {
  const result = await api.get<OrderListItem[], OrderListMeta>('/me/orders', {
    params: { page, limit },
    signal,
  });
  return { orders: result.data, meta: result.meta };
}

export async function getOrder(orderNumber: string, signal?: AbortSignal): Promise<OrderDetail> {
  return (await api.get<OrderDetail>(`/me/orders/${orderNumber}`, { signal })).data;
}

export async function getTracking(orderNumber: string, signal?: AbortSignal): Promise<Tracking> {
  return (await api.get<Tracking>(`/me/orders/${orderNumber}/tracking`, { signal })).data;
}

export async function cancelOrder(
  orderNumber: string,
  input: { reasonCode: CancelReason; comment?: string },
): Promise<{ orderNumber: string; status: string }> {
  const result = await api.post<{ orderNumber: string; status: string }>(
    `/me/orders/${orderNumber}/cancel`,
    input,
  );
  return result.data;
}

/** The invoice or credit note as a PDF; the bearer token goes in a header, never in a URL. */
export function downloadInvoice(orderNumber: string, invoiceNumber: string, type: string) {
  const query = new URLSearchParams({ type, invoiceNumber }).toString();
  return apiDownload(`/me/orders/${orderNumber}/invoice?${query}`);
}

/** A new payment attempt for an unpaid order. The key makes a repeated click one attempt. */
export async function retryPayment(
  orderNumber: string,
  idempotencyKey: string,
): Promise<{ payment: PaymentSession | null }> {
  const result = await api.post<{ payment?: PaymentSession | null }>(
    `/me/orders/${orderNumber}/retry-payment`,
    undefined,
    { idempotencyKey },
  );
  return { payment: result.data.payment ?? null };
}

/** Hands the gateway's proof of payment to the API, which checks it with the gateway itself. */
export async function verifyPayment(
  input: {
    orderNumber: string;
    providerOrderId: string;
    providerPaymentId: string;
    providerSignature: string;
  },
  idempotencyKey: string,
): Promise<PaymentVerification> {
  return (await api.post<PaymentVerification>('/payments/verify', input, { idempotencyKey })).data;
}
