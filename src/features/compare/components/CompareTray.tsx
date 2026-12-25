import { X } from 'lucide-react';
import { useId, useRef } from 'react';
import { Link } from 'react-router';

import { buttonClasses } from '@/components/ui/Button';
import { Media } from '@/components/ui/Media';
import { Skeleton } from '@/components/ui/Skeleton';
import { imagesFor, initialVariant, type ProductDetail } from '@/features/products';
import { isNotFound } from '@/lib/apiClient';
import { cn } from '@/lib/cn';

import { useComparedProducts } from '../api/compareQueries';
import { compareStore, MAX_COMPARE, useCompareEntries } from '../compareStore';

/** What the tray knows about one compared product right now. */
type Item =
  | { slug: string; state: 'ready'; product: ProductDetail }
  | { slug: string; state: 'loading' | 'gone' | 'failed' };

const removeClasses =
  'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-600 hover:bg-wine-50 hover:text-wine-700';
const nameClasses = 'block max-w-[7.5rem] truncate text-[13px] md:max-w-[10rem]';

/** The page's main region takes the focus when the tray it was in goes away. */
function focusMain(): void {
  document.getElementById('main')?.focus({ preventScroll: true });
}

/**
 * The compare tray (CUSTOMER_WEBSITE_LAYOUT §10.6 and §13): a bar at the bottom of the window
 * while the compare list has pieces in it, with a thumbnail and the name of each, a way to take
 * one off or empty the list, and "Compare now" once there are two to compare. It sticks to the
 * bottom of the window while the page scrolls and comes to rest above the footer, so it never
 * covers the end of the page. Names and pictures come from the catalogue (the list itself holds
 * slugs only), through the same cache entries as the product and compare pages.
 */
export function CompareTray() {
  const entries = useCompareEntries();
  const queries = useComparedProducts(entries.map((entry) => entry.slug));
  const headingRef = useRef<HTMLHeadingElement>(null);
  const headingId = useId();
  const count = entries.length;
  if (count === 0) return null;

  const items: Item[] = entries.map((entry, index) => {
    const query = queries[index];
    if (query?.data !== undefined) return { slug: entry.slug, state: 'ready', product: query.data };
    if (query?.isError === true) {
      return { slug: entry.slug, state: isNotFound(query.error) ? 'gone' : 'failed' };
    }
    return { slug: entry.slug, state: 'loading' };
  });

  // The button that had the focus is gone with its piece: the focus goes to the tray's heading,
  // which says how many are left, or to the page when the tray itself goes.
  const remove = (slug: string): void => {
    compareStore.remove(slug);
    if (count > 1) headingRef.current?.focus();
    else focusMain();
  };
  const clear = (): void => {
    compareStore.clear();
    focusMain();
  };

  return (
    <section
      aria-labelledby={headingId}
      className="sticky bottom-0 z-30 border-t border-line-200 bg-white shadow-2"
    >
      <div className="mx-auto grid w-full max-w-container grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-2 md:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-x-4 md:px-6 xl:px-8">
        <h2
          id={headingId}
          ref={headingRef}
          tabIndex={-1}
          className="order-1 whitespace-nowrap font-body text-sm font-semibold text-ink-900 outline-none"
        >
          Compare ({count} of {MAX_COMPARE})
        </h2>

        {/* Four pieces fit a desktop row; on a phone the strip scrolls inside the tray, never the page. */}
        <div className="order-3 col-span-2 flex min-w-0 items-center gap-3 overflow-x-auto md:order-2 md:col-span-1">
          <ul aria-label="Pieces in your compare list" className="flex shrink-0 gap-2">
            {items.map((item) => (
              <TrayItem key={item.slug} item={item} onRemove={remove} />
            ))}
          </ul>
          {count === 1 && (
            <p className="hidden min-w-0 shrink text-[13px] text-ink-600 sm:block">
              Add another piece on its product page to compare.
            </p>
          )}
        </div>

        <div className="order-2 flex shrink-0 items-center gap-1 md:order-3 md:gap-3">
          <button
            type="button"
            onClick={clear}
            className="min-h-11 px-2 text-sm text-wine-700 underline underline-offset-4"
          >
            Clear all
          </button>
          <Link
            to="/compare"
            className={cn(
              buttonClasses({ variant: count > 1 ? 'primary' : 'secondary', size: 'sm' }),
              'min-h-11',
            )}
          >
            {count > 1 ? 'Compare now' : 'View list'}
          </Link>
        </div>
      </div>
    </section>
  );
}

function TrayItem({ item, onRemove }: { item: Item; onRemove: (slug: string) => void }) {
  let body;
  let label = item.slug;
  if (item.state === 'ready') {
    const { product } = item;
    const image = imagesFor(product, initialVariant(product, null))[0];
    label = product.name;
    body = (
      <Link
        to={`/p/${product.slug}`}
        className="flex min-w-0 items-center gap-2 text-ink-900 no-underline hover:text-wine-700"
      >
        {/* The name says which piece it is; the picture adds nothing for a screen reader. */}
        <span aria-hidden="true" className="w-9 shrink-0">
          <Media src={image?.thumbUrl} alt="" sizes="36px" />
        </span>
        <span className={nameClasses}>{product.name}</span>
      </Link>
    );
  } else if (item.state === 'loading') {
    body = (
      <span role="status" aria-label="Loading product" className="flex items-center gap-2">
        <Skeleton className="aspect-[4/5] w-9" />
        <Skeleton className="h-3 w-20" />
      </span>
    );
  } else {
    body = (
      <span className={cn(nameClasses, 'pl-1 text-ink-600')}>
        {item.state === 'gone' ? 'No longer available' : 'Could not be loaded'}
      </span>
    );
  }
  return (
    <li className="flex items-center rounded-sm border border-line-200 bg-ivory-50 py-0.5 pl-1">
      {body}
      <button
        type="button"
        aria-label={`Remove ${label} from compare`}
        className={removeClasses}
        onClick={() => onRemove(item.slug)}
      >
        <X aria-hidden="true" className="h-4 w-4" />
      </button>
    </li>
  );
}
