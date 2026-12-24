import type { Autocomplete, SuggestionOption } from './types';

/** The API refuses a search term shorter than this (ecommerce-api `catalog.schemas.ts`). */
export const MIN_QUERY_LENGTH = 2;

export const searchPath = (term: string): string => `/search?q=${encodeURIComponent(term)}`;

/** The element id of an option, for `aria-activedescendant` on the input that owns the list. */
export const optionDomId = (listId: string, option: SuggestionOption): string =>
  `${listId}-${option.key}`;

/**
 * The answer as one flat list, in the order the arrow keys walk through it: query completions,
 * categories, brands, products, and last the way to the full results for what was typed.
 * Nothing matched: an empty list — there is then no result page worth offering either.
 */
export function buildOptions(data: Autocomplete, term: string): SuggestionOption[] {
  const options: SuggestionOption[] = [
    ...data.suggestions.map((text, index) => ({
      key: `suggestion-${index}`,
      kind: 'suggestion' as const,
      label: text,
      to: searchPath(text),
    })),
    ...data.categories.map((category) => ({
      key: `category-${category.slug}`,
      kind: 'category' as const,
      label: category.name,
      to: `/c/${category.slug}`,
    })),
    ...data.brands.map((brand) => ({
      key: `brand-${brand.slug}`,
      kind: 'brand' as const,
      label: brand.name,
      to: `/brands/${brand.slug}`,
    })),
    ...data.products.map((product) => ({
      key: `product-${product.slug}`,
      kind: 'product' as const,
      label: product.name,
      to: `/p/${product.slug}`,
      thumbUrl: product.thumbUrl,
      price: product.price,
    })),
  ];
  if (options.length === 0) return options;
  return [
    ...options,
    { key: 'all', kind: 'all', label: `See all results for “${term}”`, to: searchPath(term) },
  ];
}

/**
 * While the visitor keeps typing, the last answer stays on screen until the next one arrives.
 * That is only sensible while one term continues the other ("jhu" → "jhum", or back to "jh").
 */
export function answersTerm(data: Autocomplete, term: string): boolean {
  const asked = data.query.trim().toLowerCase();
  const typed = term.trim().toLowerCase();
  return typed.length >= MIN_QUERY_LENGTH && (typed.startsWith(asked) || asked.startsWith(typed));
}
