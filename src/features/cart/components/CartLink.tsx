import { ShoppingBag } from 'lucide-react';
import { Link } from 'react-router';

import { useCart } from '../api/cartQueries';

/** Header entry to the cart, with the number of pieces in it. */
export function CartLink() {
  const { itemCount } = useCart();
  const label =
    itemCount === 0 ? 'Cart, empty' : `Cart, ${itemCount} ${itemCount === 1 ? 'item' : 'items'}`;
  return (
    <Link
      to="/cart"
      aria-label={label}
      className="relative inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-900 no-underline hover:bg-wine-50"
    >
      <ShoppingBag aria-hidden="true" className="h-[22px] w-[22px]" />
      {itemCount > 0 && (
        <span
          aria-hidden="true"
          className="absolute right-0.5 top-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-wine-700 px-1 text-[11px] font-semibold leading-none text-white"
        >
          {itemCount > 99 ? '99+' : itemCount}
        </span>
      )}
    </Link>
  );
}
