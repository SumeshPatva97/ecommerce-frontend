import { ArrowLeftRight } from 'lucide-react';
import { Link } from 'react-router';

import { useCompareEntries } from '../compareStore';

/** Header entry to the compare list with its count; absent while the list is empty. */
export function CompareLink() {
  const count = useCompareEntries().length;
  if (count === 0) return null;
  return (
    <Link
      to="/compare"
      aria-label={`Compare, ${count} ${count === 1 ? 'item' : 'items'}`}
      className="relative hidden h-11 w-11 items-center justify-center rounded-full text-ink-900 no-underline hover:bg-wine-50 sm:inline-flex"
    >
      <ArrowLeftRight aria-hidden="true" className="h-[22px] w-[22px]" />
      <span
        aria-hidden="true"
        className="absolute right-0.5 top-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-wine-700 px-1 text-[11px] font-semibold leading-none text-white"
      >
        {count}
      </span>
    </Link>
  );
}
