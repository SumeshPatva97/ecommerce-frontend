import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback/EmptyState';
import { Container } from '@/components/layout/Container';
import { buttonClasses } from '@/components/ui/Button';
import { Seo } from '@/components/ui/Seo';
import { compareStore, CompareTable, MAX_COMPARE, useCompareEntries } from '@/features/compare';

/**
 * `/compare` — up to four products side by side (D-21). The list lives in this browser only;
 * what is shown about each product is asked from the catalogue every time.
 */
export function ComparePage() {
  const entries = useCompareEntries();
  const count = entries.length;
  const category = entries.find((entry) => entry.category !== null)?.category ?? null;
  const free = MAX_COMPARE - count;

  return (
    <Container className="py-8">
      <Seo title="Compare" noindex />
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="text-[clamp(1.75rem,3vw,2.5rem)]">
          Compare{count > 0 ? ` (${count} of ${MAX_COMPARE})` : ''}
        </h1>
        {count > 0 && (
          <button
            type="button"
            onClick={() => compareStore.clear()}
            className="min-h-11 text-sm text-wine-700 underline underline-offset-4"
          >
            Clear all
          </button>
        )}
      </div>
      {count === 0 ? (
        <EmptyState
          title={`Compare up to ${MAX_COMPARE} pieces`}
          action={
            <Link to="/" className={buttonClasses({ variant: 'secondary' })}>
              Browse the collection
            </Link>
          }
        >
          Use “Add to compare” on a product page to put pieces side by side.
        </EmptyState>
      ) : (
        <>
          <CompareTable entries={entries} />
          {free > 0 && (
            <p className="mt-6 text-sm text-ink-600">
              You can add {free} more {free === 1 ? 'piece' : 'pieces'} with “Add to compare” on a
              product page.
              {category !== null && (
                <>
                  {' '}
                  <Link
                    to={`/c/${category.slug}`}
                    className="font-medium text-wine-700 underline underline-offset-4"
                  >
                    Browse {category.name}
                  </Link>
                </>
              )}
            </p>
          )}
        </>
      )}
    </Container>
  );
}
