import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Container } from '@/components/layout/Container';
import { buttonClasses } from '@/components/ui/Button';
import { Seo } from '@/components/ui/Seo';
import { Skeleton } from '@/components/ui/Skeleton';
import { useWishlist, WishlistGrid } from '@/features/wishlist';

/** `/wishlist` — the signed-in customer's saved products. */
export function WishlistPage() {
  const wishlist = useWishlist();
  let body;
  if (wishlist.isPending) {
    body = (
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4" aria-busy="true">
        <Skeleton className="aspect-[4/5] w-full" />
        <Skeleton className="aspect-[4/5] w-full" />
      </div>
    );
  } else if (wishlist.isError) {
    body = (
      <ErrorState
        title="We could not load your wishlist."
        error={wishlist.error}
        onRetry={() => void wishlist.refetch()}
      />
    );
  } else if (wishlist.data.length === 0) {
    body = (
      <EmptyState
        title="Nothing saved yet"
        action={
          <Link to="/" className={buttonClasses({ variant: 'secondary' })}>
            Browse the collection
          </Link>
        }
      >
        Save pieces you like from their page and find them here later.
      </EmptyState>
    );
  } else {
    body = <WishlistGrid items={wishlist.data} />;
  }
  return (
    <Container className="py-8">
      <Seo title="Your wishlist" noindex />
      <h1 className="mb-6 text-[clamp(1.75rem,3vw,2.5rem)]">Your wishlist</h1>
      {body}
    </Container>
  );
}
