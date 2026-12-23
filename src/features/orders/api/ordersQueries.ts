import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { qk } from '@/lib/apiClient';
import { useSessionStore } from '@/stores/sessionStore';

import type { CancelReason, OrderDetail } from '../types';
import { cancelOrder, getOrder, getOrders, getTracking, ORDERS_PAGE_SIZE } from './ordersApi';

const useSignedIn = (): boolean => useSessionStore((state) => state.status === 'authenticated');

export function useOrders(page: number, limit = ORDERS_PAGE_SIZE) {
  const signedIn = useSignedIn();
  return useQuery({
    queryKey: qk.orders.list(page, limit),
    queryFn: ({ signal }) => getOrders(page, limit, signal),
    enabled: signedIn,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}

/**
 * One order. With `poll`, it is asked again every few seconds while it waits for a payment —
 * the answer to "did my payment go through" arrives from the gateway on the server's side.
 */
export function useOrder(orderNumber: string, options: { poll?: boolean } = {}) {
  const signedIn = useSignedIn();
  return useQuery({
    queryKey: qk.orders.detail(orderNumber),
    queryFn: ({ signal }) => getOrder(orderNumber, signal),
    enabled: signedIn && orderNumber !== '',
    staleTime: 0,
    refetchInterval: (query) => {
      const order: OrderDetail | undefined = query.state.data;
      return options.poll === true && order?.status === 'PENDING_PAYMENT' ? 5_000 : false;
    },
  });
}

export function useTracking(orderNumber: string, enabled: boolean) {
  const signedIn = useSignedIn();
  return useQuery({
    queryKey: qk.orders.tracking(orderNumber),
    queryFn: ({ signal }) => getTracking(orderNumber, signal),
    enabled: signedIn && enabled,
    staleTime: 60_000,
  });
}

export function useCancelOrder(orderNumber: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { reasonCode: CancelReason; comment?: string }) =>
      cancelOrder(orderNumber, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.orders.all() }),
  });
}
