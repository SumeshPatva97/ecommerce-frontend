import { api } from '@/lib/apiClient';

import type { Serviceability } from '../types';

export async function getServiceability(
  pincode: string,
  signal?: AbortSignal,
): Promise<Serviceability> {
  return (
    await api.get<Serviceability>('/shipping/serviceability', { params: { pincode }, signal })
  ).data;
}
