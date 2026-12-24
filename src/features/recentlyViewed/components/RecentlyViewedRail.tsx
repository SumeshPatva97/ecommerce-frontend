import { useId } from 'react';

import { Container } from '@/components/layout/Container';
import { ProductRail } from '@/features/products';
import { cn } from '@/lib/cn';

import { useRecentlyViewed } from '../api/recentlyViewedQueries';

type Props = {
  /** The product whose page this is: it is left out of its own rail. */
  excludeProductId?: string;
  /** Fewer products than this and nothing is rendered. The layouts say 2 (OQ-33). */
  minItems?: number;
  /** Wraps the content in the page container, for pages whose sections span the full width. */
  contained?: boolean;
  className?: string;
};

/**
 * "Recently viewed": the customer's list when signed in, the browser's own list otherwise.
 * Personal and secondary, so it takes no room while loading and stays away on an error; a page
 * never has to reserve a place for it.
 */
export function RecentlyViewedRail({
  excludeProductId,
  minItems = 2,
  contained = false,
  className,
}: Props) {
  const titleId = useId();
  const { products } = useRecentlyViewed();
  const shown = products.filter((product) => product.id !== excludeProductId);
  if (shown.length === 0 || shown.length < minItems) return null;

  const content = (
    <>
      <h2 id={titleId} className="mb-6">
        Recently viewed
      </h2>
      <ProductRail products={shown} label="Recently viewed" />
    </>
  );
  return (
    <section aria-labelledby={titleId} className={cn('py-12', className)}>
      {contained ? <Container>{content}</Container> : content}
    </section>
  );
}
