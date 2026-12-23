import { Heart } from 'lucide-react';
import { Link } from 'react-router';

/** Header entry to the wishlist. An anonymous visitor is asked to sign in by the page's guard. */
export function WishlistLink() {
  return (
    <Link
      to="/wishlist"
      aria-label="Wishlist"
      className="hidden h-11 w-11 items-center justify-center rounded-full text-ink-900 no-underline hover:bg-wine-50 sm:inline-flex"
    >
      <Heart aria-hidden="true" className="h-[22px] w-[22px]" />
    </Link>
  );
}
