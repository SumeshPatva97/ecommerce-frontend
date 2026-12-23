import { api } from '@/lib/apiClient';
import type { Money } from '@/types/api';

import type {
  CheckoutSummary,
  PlacedOrder,
  PlaceOrderInput,
  QuoteRequest,
  ShippingMethod,
  ShippingMethodsMeta,
} from '../types';

export async function getShippingMethods(
  pincode: string,
  cartValue: Money | undefined,
  signal?: AbortSignal,
): Promise<{ methods: ShippingMethod[]; serviceable: boolean | null }> {
  const result = await api.get<ShippingMethod[], ShippingMethodsMeta>('/shipping/methods', {
    params: { pincode, cartValue },
    signal,
  });
  return { methods: result.data, serviceable: result.meta?.serviceable ?? null };
}

/** The binding quote for the choices made so far. Nothing is reserved or charged by it. */
export async function getCheckoutSummary(
  request: QuoteRequest,
  signal?: AbortSignal,
): Promise<CheckoutSummary> {
  return (await api.post<CheckoutSummary>('/checkout/summary', request, { signal })).data;
}

/** Places the order. The same key on a repeat returns the first answer instead of a second order. */
export async function placeOrder(
  input: PlaceOrderInput,
  idempotencyKey: string,
): Promise<PlacedOrder> {
  return (await api.post<PlacedOrder>('/checkout/orders', input, { idempotencyKey })).data;
}
