import { api } from '@/lib/apiClient';

import type { Autocomplete } from '../types';

export async function getAutocomplete(q: string, signal?: AbortSignal): Promise<Autocomplete> {
  return (await api.get<Autocomplete>('/search/autocomplete', { params: { q }, signal })).data;
}
