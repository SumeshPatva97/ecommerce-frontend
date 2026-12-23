import { useQuery } from '@tanstack/react-query';

import { qk } from '@/lib/apiClient';

import { getServiceability } from './shippingApi';

/** Runs only for a complete six-digit pincode. */
export function useServiceability(pincode: string | null) {
  return useQuery({
    queryKey: qk.serviceability(pincode ?? ''),
    queryFn: ({ signal }) => getServiceability(pincode ?? '', signal),
    enabled: pincode !== null,
    staleTime: 60_000,
  });
}
