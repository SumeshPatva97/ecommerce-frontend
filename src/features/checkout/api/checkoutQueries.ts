import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { qk } from '@/lib/apiClient';
import type { Money } from '@/types/api';

import type { QuoteRequest } from '../types';
import { getCheckoutSummary, getShippingMethods } from './checkoutApi';

/** Delivery methods for the chosen address, priced for this cart. */
export function useShippingMethods(pincode: string | undefined, cartValue: Money | undefined) {
  return useQuery({
    queryKey: qk.checkout.methods(pincode ?? '', cartValue),
    queryFn: ({ signal }) => getShippingMethods(pincode ?? '', cartValue, signal),
    enabled: pincode !== undefined,
    staleTime: 60_000,
  });
}

/**
 * The binding quote for the choices made so far. `cartVersion` changes whenever the cart does,
 * so a quote is never shown for a cart that has moved on; it is also asked for again each time
 * a step opens (prices and stock must be current, FRONTEND_STRUCTURE.md §9.2).
 */
export function useCheckoutSummary(request: QuoteRequest | null, cartVersion: string) {
  return useQuery({
    queryKey: qk.checkout.summary(request ?? {}, cartVersion),
    queryFn: ({ signal }) => getCheckoutSummary(request as QuoteRequest, signal),
    enabled: request !== null,
    staleTime: 0,
    gcTime: 0,
    retry: false,
    placeholderData: keepPreviousData,
  });
}
