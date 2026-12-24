import { SlidersHorizontal } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';

import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Button } from '@/components/ui/Button';
import { Pagination } from '@/components/ui/Pagination';
import {
  clearFilters,
  countActiveFilters,
  parseListingParams,
  serializeListingParams,
  withFilters,
  withPage,
  type ListingParams,
  type SortKey,
} from '@/lib/urlState';

import { useFacets, useProductListing } from '../api/productsQueries';
import type { ListingScope } from '../types';
import { ActiveFilters } from './ActiveFilters';
import { FilterPanel } from './FilterPanel';
import { FilterSheet } from './FilterSheet';
import { ProductGrid, ProductGridSkeleton } from './ProductGrid';
import { SortSelect } from './SortSelect';

type Props = {
  /** What the page fixes: its category, its collection or its brand. A search fixes nothing. */
  scope: ListingScope;
  /** False while the page cannot say yet what to list (e.g. a search without a term). */
  enabled?: boolean;
};

/** The listing parameters of the current URL, parsed on every render: the URL is the state. */
/* eslint-disable-next-line react-refresh/only-export-components -- small hook that belongs to this component */
export function useListingParams(): ListingParams {
  const [searchParams] = useSearchParams();
  return parseListingParams(searchParams);
}

/**
 * A product listing with filters, sort and pagination (FRONTEND_STRUCTURE.md §10). Everything the
 * visitor chooses is written to the URL; the grid, the counts and the filter groups are whatever
 * the API answers for that URL.
 */
export function ProductListing({ scope, enabled = true }: Props) {
  const urlParams = useListingParams();
  // A brand page fixes the brand: a `brand` parameter in its URL has no say and is not shown.
  const params =
    scope.brand === undefined || urlParams.brand.length === 0
      ? urlParams
      : { ...urlParams, brand: [] };
  const location = useLocation();
  const navigate = useNavigate();
  const [sheetOpen, setSheetOpen] = useState(false);
  const top = useRef<HTMLDivElement>(null);

  const listing = useProductListing(scope, params, enabled);
  const facets = useFacets(scope, params, enabled);

  const hrefFor = (next: ListingParams): string => {
    const query = serializeListingParams(next);
    return query === '' ? location.pathname : `${location.pathname}?${query}`;
  };
  const applyFilters = (change: Partial<Omit<ListingParams, 'page'>>): void => {
    void navigate(hrefFor(withFilters(params, change)));
  };
  const clearAll = (): void => {
    void navigate(hrefFor(clearFilters(params)));
  };

  const meta = listing.data?.meta;
  const totalPages = meta?.totalPages ?? 0;

  // Rule 4: a page beyond the last one moves to the last page, without a new history entry.
  useEffect(() => {
    if (
      meta !== undefined &&
      totalPages > 0 &&
      params.page > totalPages &&
      !listing.isPlaceholderData
    ) {
      const query = serializeListingParams(withPage(params, totalPages));
      void navigate(query === '' ? location.pathname : `${location.pathname}?${query}`, {
        replace: true,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reacts to the answer for this page only
  }, [meta, totalPages, params.page, listing.isPlaceholderData]);

  if (!enabled) return null;

  if (listing.isError && listing.data === undefined) {
    return (
      <ErrorState
        title="We could not load these products."
        error={listing.error}
        onRetry={() => void listing.refetch()}
      />
    );
  }

  const items = listing.data?.items ?? [];
  const total = meta?.totalItems ?? 0;
  const limit = meta?.limit ?? 30;
  const page = meta?.page ?? params.page;
  const first = total === 0 ? 0 : (page - 1) * limit + 1;
  const last = Math.min(page * limit, total);
  const activeCount = countActiveFilters(params);
  const sort: SortKey = params.sort ?? meta?.sort ?? 'newest';
  const withRelevance = params.q !== null;
  const changeSort = (next: SortKey): void => applyFilters({ sort: next });

  const panel = (idPrefix: string) =>
    facets.data === undefined ? null : (
      <FilterPanel
        // On a brand page the brand is not a choice, so its filter group is left out.
        facets={scope.brand === undefined ? facets.data : { ...facets.data, brands: [] }}
        params={params}
        scope={scope}
        onChange={applyFilters}
        idPrefix={idPrefix}
      />
    );

  return (
    <div ref={top} className="grid scroll-mt-40 gap-8 xl:grid-cols-[264px_minmax(0,1fr)]">
      <aside aria-label="Filters" className="hidden xl:block">
        <div className="flex items-center justify-between border-b border-line-200 pb-3">
          <h2 className="font-body text-[13px] font-semibold uppercase tracking-[0.14em]">
            Filters
          </h2>
          {activeCount > 0 && (
            <button
              type="button"
              onClick={clearAll}
              className="text-sm text-wine-700 underline underline-offset-4"
            >
              Clear all
            </button>
          )}
        </div>
        {panel('filters')}
      </aside>

      <section aria-labelledby="listing-results">
        <h2 id="listing-results" className="sr-only">
          Products
        </h2>

        <div className="mb-4 xl:hidden">
          <Button variant="secondary" block onClick={() => setSheetOpen(true)}>
            <SlidersHorizontal aria-hidden="true" className="h-4 w-4" />
            Filter &amp; sort{activeCount > 0 ? ` (${activeCount})` : ''}
          </Button>
        </div>

        <ActiveFilters
          params={params}
          facets={facets.data}
          onChange={applyFilters}
          onClear={clearAll}
        />

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm" aria-live="polite">
            {listing.isPending ? (
              'Loading products…'
            ) : total === 0 ? (
              'No products'
            ) : (
              <>
                Showing{' '}
                <b>
                  {first}–{last}
                </b>{' '}
                of <b>{total}</b> {total === 1 ? 'product' : 'products'}
              </>
            )}
          </p>
          <div className="hidden xl:block">
            <SortSelect
              id="listing-sort"
              value={sort}
              onChange={changeSort}
              withRelevance={withRelevance}
            />
          </div>
        </div>

        {listing.isPending ? (
          <ProductGridSkeleton />
        ) : items.length === 0 ? (
          activeCount > 0 ? (
            <EmptyState
              title="No products match these filters"
              action={
                <Button variant="secondary" size="sm" onClick={clearAll}>
                  Clear filters
                </Button>
              }
            >
              Try removing a filter or widening the price range.
            </EmptyState>
          ) : (
            <EmptyState title="Nothing here yet">New pieces are added regularly.</EmptyState>
          )
        ) : (
          <ProductGrid products={items} dimmed={listing.isPlaceholderData} />
        )}

        <Pagination
          page={page}
          totalPages={totalPages}
          hrefFor={(target) => hrefFor(withPage(params, target))}
          onNavigate={() => top.current?.scrollIntoView?.({ block: 'start' })}
        />
      </section>

      <FilterSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onClear={clearAll}
        resultCount={listing.isPending ? null : total}
      >
        {/* Rendered only while open: a closed sheet must not duplicate the form controls. */}
        {sheetOpen && (
          <>
            <div className="border-b border-line-200 py-4">
              <SortSelect
                id="sheet-sort"
                value={sort}
                onChange={changeSort}
                withRelevance={withRelevance}
              />
            </div>
            {panel('sheet')}
          </>
        )}
      </FilterSheet>
    </div>
  );
}
