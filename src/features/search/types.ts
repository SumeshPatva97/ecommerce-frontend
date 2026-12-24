import type { Money } from '@/types/api';

/**
 * `GET /search/autocomplete?q=` (ecommerce-api `catalog.service.ts`): at most 6 products, 4
 * categories and 3 brands. `suggestions` (query completions) is always empty for now — the API
 * has no search-term store yet — and is shown as soon as it carries something.
 */
export type Autocomplete = {
  query: string;
  products: { slug: string; name: string; thumbUrl: string | null; price: Money | null }[];
  categories: { slug: string; name: string }[];
  brands: { slug: string; name: string }[];
  suggestions: string[];
};

export type SuggestionKind = 'suggestion' | 'category' | 'brand' | 'product' | 'all';

/** One selectable row of the suggestion list. `to` is a path inside the storefront. */
export type SuggestionOption = {
  key: string;
  kind: SuggestionKind;
  label: string;
  to: string;
  thumbUrl?: string | null;
  price?: Money | null;
};
