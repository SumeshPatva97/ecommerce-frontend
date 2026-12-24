import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { STALE } from '@/lib/apiClient';

import { MIN_QUERY_LENGTH } from '../options';
import { getAutocomplete } from './searchApi';

/**
 * Suggestions for a search term; an empty or too short term asks nothing. When the term changes
 * the request for the old one is cancelled (the query function hands on the abort signal), and
 * the old answer stays available as placeholder until the new one is there.
 */
export function useAutocomplete(term: string) {
  return useQuery({
    queryKey: ['search', 'autocomplete', term.toLowerCase()] as const,
    queryFn: ({ signal }) => getAutocomplete(term, signal),
    enabled: term.length >= MIN_QUERY_LENGTH,
    // The products carry prices.
    staleTime: STALE.priced,
    placeholderData: keepPreviousData,
    // Suggestions are a convenience: a failed request is not repeated, Enter still searches.
    retry: false,
  });
}
