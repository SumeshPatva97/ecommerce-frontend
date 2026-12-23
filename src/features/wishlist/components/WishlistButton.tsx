import { Heart } from 'lucide-react';
import { Link, useLocation } from 'react-router';

import { FormAlert } from '@/components/feedback/FormAlert';
import { buttonClasses } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { toProblem } from '@/lib/forms';
import { loginUrl } from '@/lib/returnTo';
import { useSessionStore } from '@/stores/sessionStore';

import { useWishlist, useWishlistActions } from '../api/wishlistQueries';

const classes = cn(buttonClasses({ variant: 'secondary', size: 'lg', block: true }));

/**
 * "Save to wishlist" of the product page. The wishlist belongs to an account, so an anonymous
 * visitor is sent to sign in and comes back to this product.
 */
export function WishlistButton({ productId }: { productId: string }) {
  const status = useSessionStore((state) => state.status);
  const location = useLocation();
  const wishlist = useWishlist();
  const { add, remove } = useWishlistActions();

  if (status !== 'authenticated') {
    return (
      <Link to={loginUrl(`${location.pathname}${location.search}`)} className={classes}>
        <Heart aria-hidden="true" className="h-[18px] w-[18px]" />
        Save to wishlist
      </Link>
    );
  }

  const saved = wishlist.data?.find((item) => item.productId === productId);
  const busy = wishlist.isPending || add.isPending || remove.isPending;
  const failure = add.error ?? remove.error;
  return (
    <div>
      <button
        type="button"
        className={classes}
        aria-pressed={saved !== undefined}
        disabled={busy}
        onClick={() => {
          if (saved === undefined) add.mutate(productId);
          else remove.mutate(saved.id);
        }}
      >
        <Heart
          aria-hidden="true"
          className={cn('h-[18px] w-[18px]', saved !== undefined && 'fill-current')}
        />
        {saved === undefined ? 'Save to wishlist' : 'Saved to wishlist'}
      </button>
      {failure != null && <FormAlert className="mt-2" problem={toProblem(failure)} />}
    </div>
  );
}
