import { Link } from 'react-router';

import { Badge } from '@/components/ui/Badge';
import { buttonClasses } from '@/components/ui/Button';
import { Media } from '@/components/ui/Media';
import { Price } from '@/components/ui/Price';
import { Rating } from '@/components/ui/Rating';
import { cn } from '@/lib/cn';

import type { ProductCardDto } from '../types';

const CARD_SIZES = '(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw';

type Props = {
  product: ProductCardDto;
  /** First row of a listing: load the image at once. */
  priority?: boolean;
};

/**
 * One product in a grid or rail. Prices, the discount and the stock state are shown exactly as
 * the API sent them. The card links to the product page; adding to the cart from a card arrives
 * with the cart (milestone SF-4).
 */
export function ProductCard({ product, priority = false }: Props) {
  const { price, availability } = product;
  const href = `/p/${product.slug}`;
  const soldOut = !availability.inStock;
  const colours = product.swatches.length;

  return (
    <article className="group relative flex h-full flex-col gap-2">
      <div className={cn('relative overflow-hidden rounded-sm', soldOut && 'opacity-70')}>
        <Link to={href} tabIndex={-1} aria-hidden="true" className="block">
          <Media src={product.primaryImage?.url} alt="" sizes={CARD_SIZES} priority={priority} />
          {product.hoverImage && (
            <span className="absolute inset-0 opacity-0 transition-opacity duration-300 [@media(hover:hover)]:group-hover:opacity-100">
              <Media src={product.hoverImage.url} alt="" sizes={CARD_SIZES} />
            </span>
          )}
        </Link>
        <div className="pointer-events-none absolute left-2 top-2 z-10 flex flex-col items-start gap-1">
          {soldOut && <Badge tone="soldOut">Sold out</Badge>}
          {!soldOut && product.badges.includes('NEW_ARRIVAL') && <Badge tone="new">New</Badge>}
          {!soldOut && product.badges.includes('BEST_SELLER') && (
            <Badge tone="best">Bestseller</Badge>
          )}
          {!soldOut && price.discountPercentMax > 0 && (
            <Badge tone="off">{price.discountPercentMax}% Off</Badge>
          )}
          {!soldOut && availability.lowStock && <Badge tone="low">Low stock</Badge>}
        </div>
      </div>

      <h3 className="font-body text-sm font-normal leading-snug">
        <Link
          to={href}
          className="line-clamp-2 min-h-[2.8em] text-ink-900 no-underline hover:text-wine-700"
        >
          {product.name}
        </Link>
      </h3>

      {price.min !== null ? (
        <Price
          now={price.min}
          mrp={price.hasRange ? null : price.mrpMin}
          discountPercent={price.hasRange ? 0 : price.discountPercentMax}
          from={price.hasRange}
        />
      ) : (
        <p className="text-sm text-ink-600">Price on request</p>
      )}
      {price.promotionLabel && <p className="text-xs text-wine-700">{price.promotionLabel}</p>}

      <div className="flex min-h-4 items-center gap-2 text-xs text-ink-600">
        <Rating average={product.rating.average} count={product.rating.count} />
        {colours > 1 && <span>{colours} colours</span>}
      </div>

      <div className="mt-auto xl:opacity-0 xl:transition-opacity xl:group-focus-within:opacity-100 xl:group-hover:opacity-100">
        <Link
          to={href}
          aria-label={`View details: ${product.name}`}
          className={buttonClasses({
            variant: soldOut ? 'ghost' : 'secondary',
            size: 'sm',
            block: true,
          })}
        >
          View details
        </Link>
      </div>
    </article>
  );
}
