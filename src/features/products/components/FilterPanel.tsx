import { useState, type FormEvent, type ReactNode } from 'react';

import { Button } from '@/components/ui/Button';
import { formatINR } from '@/lib/money';
import { toggleValue, type ListingParams } from '@/lib/urlState';

import type { Facets, ListingScope } from '../types';

type Props = {
  facets: Facets;
  params: ListingParams;
  scope: ListingScope;
  /** Receives the filter change; the caller resets the page and updates the URL. */
  onChange: (change: Partial<Omit<ListingParams, 'page'>>) => void;
  /** Distinguishes the ids of the desktop panel from those of the mobile sheet. */
  idPrefix: string;
};

function Group({
  title,
  children,
  open = true,
}: {
  title: string;
  children: ReactNode;
  open?: boolean;
}) {
  return (
    <details open={open} className="group/filter border-b border-line-200">
      <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-sm font-medium tracking-[0.04em]">
        {title}
        <span aria-hidden="true" className="text-xl text-ink-600 group-open/filter:hidden">
          +
        </span>
        <span aria-hidden="true" className="hidden text-xl text-ink-600 group-open/filter:inline">
          –
        </span>
      </summary>
      <div className="pb-4 text-sm">{children}</div>
    </details>
  );
}

type OptionProps = {
  id: string;
  label: string;
  count: number;
  checked: boolean;
  onToggle: () => void;
};

function Option({ id, label, count, checked, onToggle }: OptionProps) {
  return (
    <label htmlFor={id} className="flex min-h-9 w-full cursor-pointer items-center gap-2">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={onToggle}
        className="h-[18px] w-[18px] accent-wine-700"
      />
      <span>{label}</span>
      <span className="ml-auto text-xs text-ink-600">({count})</span>
    </label>
  );
}

function PriceFilter({ facets, params, onChange, idPrefix }: Omit<Props, 'scope'>) {
  const [min, setMin] = useState(params.minPrice === null ? '' : String(params.minPrice));
  const [max, setMax] = useState(params.maxPrice === null ? '' : String(params.maxPrice));

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const parse = (value: string): number | null =>
      /^\d{1,9}$/.test(value.trim()) ? Number(value) : null;
    let low = parse(min);
    let high = parse(max);
    if (low !== null && high !== null && low > high) [low, high] = [high, low];
    onChange({ minPrice: low, maxPrice: high });
  };

  const input =
    'min-h-10 w-full rounded-sm border border-line-400 bg-white px-2 text-sm text-ink-900 tabular-nums';
  return (
    <form onSubmit={submit} noValidate>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <label htmlFor={`${idPrefix}-min-price`} className="sr-only">
          Minimum price in rupees
        </label>
        <input
          id={`${idPrefix}-min-price`}
          inputMode="numeric"
          placeholder="Min"
          value={min}
          onChange={(event) => setMin(event.target.value)}
          className={input}
        />
        <span aria-hidden="true" className="text-ink-600">
          –
        </span>
        <label htmlFor={`${idPrefix}-max-price`} className="sr-only">
          Maximum price in rupees
        </label>
        <input
          id={`${idPrefix}-max-price`}
          inputMode="numeric"
          placeholder="Max"
          value={max}
          onChange={(event) => setMax(event.target.value)}
          className={input}
        />
      </div>
      {facets.price.min !== null && facets.price.max !== null && (
        <p className="mt-2 text-xs text-ink-600">
          Range in results: {formatINR(facets.price.min)} – {formatINR(facets.price.max)}
        </p>
      )}
      <Button type="submit" variant="secondary" size="sm" className="mt-3">
        Apply price
      </Button>
    </form>
  );
}

/** The filter groups of a listing, built from `GET /products/facets`. Used on desktop and in the mobile sheet. */
export function FilterPanel({ facets, params, scope, onChange, idPrefix }: Props) {
  const showCategories = scope.category === undefined && facets.categories.length > 0;
  const showCollections = scope.collection === undefined && facets.collections.length > 0;

  return (
    <div>
      {showCategories && (
        <Group title="Category">
          {facets.categories.map((category) => (
            <Option
              key={category.slug}
              id={`${idPrefix}-category-${category.slug}`}
              label={category.name}
              count={category.count}
              checked={params.category === category.slug}
              onToggle={() =>
                onChange({ category: params.category === category.slug ? null : category.slug })
              }
            />
          ))}
        </Group>
      )}

      <Group title="Price">
        {/* Remounted when the URL changes the range, so Back, Forward and "Clear all" show in the inputs. */}
        <PriceFilter
          key={`${params.minPrice ?? ''}-${params.maxPrice ?? ''}`}
          facets={facets}
          params={params}
          onChange={onChange}
          idPrefix={idPrefix}
        />
      </Group>

      {facets.attributes.map((attribute) => (
        <Group key={attribute.slug} title={attribute.name}>
          {attribute.values.map((value) => (
            <Option
              key={value.slug}
              id={`${idPrefix}-${attribute.slug}-${value.slug}`}
              label={value.label}
              count={value.count}
              checked={(params.attributes[attribute.slug] ?? []).includes(value.slug)}
              onToggle={() =>
                onChange({
                  attributes: {
                    ...params.attributes,
                    [attribute.slug]: toggleValue(
                      params.attributes[attribute.slug] ?? [],
                      value.slug,
                    ),
                  },
                })
              }
            />
          ))}
        </Group>
      ))}

      {showCollections && (
        <Group title="Collection">
          {facets.collections.map((collection) => (
            <Option
              key={collection.slug}
              id={`${idPrefix}-collection-${collection.slug}`}
              label={collection.name}
              count={collection.count}
              checked={params.collection.includes(collection.slug)}
              onToggle={() =>
                onChange({ collection: toggleValue(params.collection, collection.slug) })
              }
            />
          ))}
        </Group>
      )}

      {facets.brands.length > 0 && (
        <Group title="Brand">
          {facets.brands.map((brand) => (
            <Option
              key={brand.slug}
              id={`${idPrefix}-brand-${brand.slug}`}
              label={brand.name}
              count={brand.count}
              checked={params.brand.includes(brand.slug)}
              onToggle={() => onChange({ brand: toggleValue(params.brand, brand.slug) })}
            />
          ))}
        </Group>
      )}

      <Group title="Availability">
        <Option
          id={`${idPrefix}-in-stock`}
          label="In stock only"
          count={facets.availability.inStock}
          checked={params.inStockOnly}
          onToggle={() => onChange({ inStockOnly: !params.inStockOnly })}
        />
      </Group>
    </div>
  );
}
