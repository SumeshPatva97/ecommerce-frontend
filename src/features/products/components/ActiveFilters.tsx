import { X } from 'lucide-react';

import { formatINR } from '@/lib/money';
import { countActiveFilters, toggleValue, type ListingParams } from '@/lib/urlState';

import type { Facets } from '../types';

type Props = {
  params: ListingParams;
  facets: Facets | undefined;
  onChange: (change: Partial<Omit<ListingParams, 'page'>>) => void;
  onClear: () => void;
};

type Chip = { key: string; label: string; remove: () => void };

function priceLabel(min: number | null, max: number | null): string {
  const rupees = (n: number): string => formatINR(String(n));
  if (min !== null && max !== null) return `${rupees(min)} – ${rupees(max)}`;
  if (min !== null) return `From ${rupees(min)}`;
  return `Up to ${rupees(max ?? 0)}`;
}

/** The filters now in force, each removable on its own, and "Clear all". */
export function ActiveFilters({ params, facets, onChange, onClear }: Props) {
  if (countActiveFilters(params) === 0) return null;
  const name = (list: { slug: string; name: string }[] | undefined, slug: string): string =>
    list?.find((item) => item.slug === slug)?.name ?? slug;

  const chips: Chip[] = [];
  if (params.category !== null) {
    chips.push({
      key: 'category',
      label: `Category: ${name(facets?.categories, params.category)}`,
      remove: () => onChange({ category: null }),
    });
  }
  if (params.minPrice !== null || params.maxPrice !== null) {
    chips.push({
      key: 'price',
      label: `Price: ${priceLabel(params.minPrice, params.maxPrice)}`,
      remove: () => onChange({ minPrice: null, maxPrice: null }),
    });
  }
  for (const [code, values] of Object.entries(params.attributes)) {
    const attribute = facets?.attributes.find((item) => item.slug === code);
    for (const value of values) {
      const label = attribute?.values.find((item) => item.slug === value)?.label ?? value;
      chips.push({
        key: `${code}:${value}`,
        label: `${attribute?.name ?? code}: ${label}`,
        remove: () =>
          onChange({ attributes: { ...params.attributes, [code]: toggleValue(values, value) } }),
      });
    }
  }
  for (const slug of params.collection) {
    chips.push({
      key: `collection:${slug}`,
      label: `Collection: ${name(facets?.collections, slug)}`,
      remove: () => onChange({ collection: toggleValue(params.collection, slug) }),
    });
  }
  for (const slug of params.brand) {
    chips.push({
      key: `brand:${slug}`,
      label: `Brand: ${name(facets?.brands, slug)}`,
      remove: () => onChange({ brand: toggleValue(params.brand, slug) }),
    });
  }
  if (params.inStockOnly) {
    chips.push({
      key: 'stock',
      label: 'In stock only',
      remove: () => onChange({ inStockOnly: false }),
    });
  }

  return (
    <ul aria-label="Active filters" className="mb-4 flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <li key={chip.key}>
          <button
            type="button"
            onClick={chip.remove}
            aria-label={`Remove filter ${chip.label}`}
            className="inline-flex h-8 items-center gap-2 rounded-full border border-wine-700 bg-wine-50 px-3 text-[13px] text-wine-700"
          >
            {chip.label}
            <X aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
        </li>
      ))}
      <li>
        <button
          type="button"
          onClick={onClear}
          className="text-sm text-wine-700 underline underline-offset-4"
        >
          Clear all
        </button>
      </li>
    </ul>
  );
}
