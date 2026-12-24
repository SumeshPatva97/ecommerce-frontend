import { ArrowLeftRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { buttonClasses } from '@/components/ui/Button';

import {
  compareStore,
  MAX_COMPARE,
  useCompareEntries,
  type CompareCategory,
} from '../compareStore';

type Props = {
  /** Slug and name of the product this button belongs to. */
  slug: string;
  name: string;
  /** Its top-level category (first breadcrumb entry); a comparison stays within one. */
  category: CompareCategory | null;
};

const linkClasses = 'font-medium text-wine-700 underline underline-offset-4';
const noticeClasses =
  'rounded-sm border border-line-400 bg-white px-4 py-3 text-left text-sm text-ink-900';

/**
 * "Add to compare" of the product page — the only place a product is added from (R-33). A full
 * list or a list about another category is explained and the way on is offered; nothing is
 * replaced without being asked (CUSTOMER_WEBSITE_LAYOUT §13).
 */
export function CompareToggle({ slug, name, category }: Props) {
  const entries = useCompareEntries();
  // What stood in the way of the last click, remembered for the product it was about.
  const [refused, setRefused] = useState<{ slug: string; why: 'full' | 'other-category' } | null>(
    null,
  );
  const added = entries.some((entry) => entry.slug === slug);
  const listCategory = entries.find((entry) => entry.category !== null)?.category ?? null;

  // The message goes as soon as it is no longer true (a piece was removed, also in another tab).
  const why = refused?.slug === slug && !added ? refused.why : null;
  const full = why === 'full' && entries.length >= MAX_COMPARE;
  const otherCategory =
    why === 'other-category' &&
    listCategory !== null &&
    category !== null &&
    listCategory.slug !== category.slug;

  const toggle = (): void => {
    if (added) {
      compareStore.remove(slug);
      setRefused(null);
      return;
    }
    const result = compareStore.add(slug, category);
    setRefused(result === 'full' || result === 'other-category' ? { slug, why: result } : null);
  };

  return (
    <div>
      <button
        type="button"
        className={buttonClasses({ variant: 'ghost', size: 'md', block: true })}
        aria-pressed={added}
        onClick={toggle}
      >
        <ArrowLeftRight aria-hidden="true" className="h-[18px] w-[18px]" />
        {added ? 'Added to compare' : 'Add to compare'}
      </button>
      {/* Read out when it changes; the notices inside are plain boxes, not live regions of their own. */}
      <div className="mt-2 text-center text-sm text-ink-600" aria-live="polite">
        {added && (
          <p>
            {entries.length} of {MAX_COMPARE} in your compare list.{' '}
            <Link to="/compare" className={linkClasses}>
              View compare list
            </Link>
          </p>
        )}
        {full && (
          <div className={noticeClasses}>
            <p>
              Your compare list is full ({MAX_COMPARE} of {MAX_COMPARE}). Replace the piece you
              added first with {name}, or choose what to remove in your{' '}
              <Link to="/compare" className={linkClasses}>
                compare list
              </Link>
              .
            </p>
            <button
              type="button"
              className={`${linkClasses} mt-2`}
              onClick={() => {
                compareStore.replaceOldest(slug, category);
                setRefused(null);
              }}
            >
              Replace the oldest
            </button>
          </div>
        )}
        {otherCategory && (
          <div className={noticeClasses}>
            <p>Your compare list is for {listCategory.name} only.</p>
            <button
              type="button"
              className={`${linkClasses} mt-2`}
              onClick={() => {
                compareStore.startWith(slug, category);
                setRefused(null);
              }}
            >
              Start a new comparison with {name}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
