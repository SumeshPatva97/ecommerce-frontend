import { Link } from 'react-router';

import { FormAlert } from '@/components/feedback/FormAlert';
import { Button } from '@/components/ui/Button';
import { Media } from '@/components/ui/Media';
import { isApiError } from '@/lib/apiClient';
import { toProblem } from '@/lib/forms';
import { formatINR } from '@/lib/money';

import { useWishlistActions } from '../api/wishlistQueries';
import type { WishlistItem } from '../types';

function priceText(price: WishlistItem['price']): string | null {
  if (price.min === null) return null;
  if (price.max === null || price.max === price.min) return formatINR(price.min);
  return `${formatINR(price.min)} – ${formatINR(price.max)}`;
}

/** A product with several options has to be chosen on its own page first. */
const needsOption = (error: unknown): boolean =>
  isApiError(error) && error.details.some((detail) => detail.code === 'VARIANT_REQUIRED');

export function WishlistGrid({ items }: { items: WishlistItem[] }) {
  const { remove, moveToCart } = useWishlistActions();
  const failedId = moveToCart.isError
    ? moveToCart.variables
    : remove.isError
      ? remove.variables
      : null;
  const failure = moveToCart.error ?? remove.error;

  return (
    <ul
      aria-label="Saved products"
      className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 xl:grid-cols-4"
    >
      {items.map((item) => {
        const href = `/p/${item.productSlug}`;
        const price = priceText(item.price);
        const busy =
          (moveToCart.isPending && moveToCart.variables === item.id) ||
          (remove.isPending && remove.variables === item.id);
        return (
          <li key={item.id} className="flex flex-col gap-2">
            <Link to={href} tabIndex={-1} aria-hidden="true" className="block">
              <Media
                src={item.image?.url}
                alt=""
                sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw"
              />
            </Link>
            <h3 className="font-body text-sm font-normal leading-snug">
              <Link to={href} className="text-ink-900 no-underline hover:text-wine-700">
                {item.name}
              </Link>
            </h3>
            {price !== null && <p className="text-base font-semibold tabular-nums">{price}</p>}
            {!item.availability.isAvailable ? (
              <p className="text-sm text-ink-600">No longer available</p>
            ) : !item.availability.inStock ? (
              <p className="text-sm text-ink-600">Sold out</p>
            ) : null}
            <div className="mt-auto flex flex-col gap-1">
              <Button
                size="sm"
                disabled={busy || !item.availability.isAvailable || !item.availability.inStock}
                aria-label={`Move ${item.name} to cart`}
                onClick={() => moveToCart.mutate(item.id)}
              >
                Move to cart
              </Button>
              <button
                type="button"
                disabled={busy}
                aria-label={`Remove ${item.name} from wishlist`}
                onClick={() => remove.mutate(item.id)}
                className="min-h-11 text-sm text-wine-700 underline underline-offset-4 disabled:opacity-50"
              >
                Remove
              </button>
            </div>
            {failedId === item.id &&
              (needsOption(failure) ? (
                <FormAlert tone="info">
                  This piece comes in several options.{' '}
                  <Link
                    to={href}
                    className="font-medium text-wine-700 underline underline-offset-4"
                  >
                    Choose one
                  </Link>
                </FormAlert>
              ) : (
                <FormAlert problem={toProblem(failure)} />
              ))}
          </li>
        );
      })}
    </ul>
  );
}
