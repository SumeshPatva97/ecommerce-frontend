import { Link } from 'react-router';

import { Button } from '@/components/ui/Button';
import { Price } from '@/components/ui/Price';
import { Stars } from '@/components/ui/Rating';

import type { ProductDetail, ProductVariant } from '../types';
import { VariantPicker } from './VariantPicker';

type Props = {
  product: ProductDetail;
  variant: ProductVariant | null;
  onSelect: (axis: string, value: string) => void;
};

/** Name, rating, price, variant choice and stock state of the product page. */
export function BuyBox({ product, variant, onSelect }: Props) {
  const reviewCount = product.rating.count;
  const status = variant?.availability.status ?? 'OUT_OF_STOCK';
  const eyebrow = [product.category?.name, product.collections[0]?.name]
    .filter(Boolean)
    .join(' · ');

  return (
    <div>
      {eyebrow !== '' && (
        <p className="text-xs font-medium uppercase tracking-eyebrow text-gold-700">{eyebrow}</p>
      )}
      <h1 className="mb-2 mt-1 text-[clamp(1.75rem,3vw,2.5rem)]">{product.name}</h1>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        {reviewCount > 0 && (
          <a
            href="#reviews"
            className="inline-flex items-center gap-2 text-ink-900 no-underline hover:underline"
          >
            <Stars rating={Number(product.rating.average)} />
            <span>{Number(product.rating.average).toFixed(1)}</span>
            <span className="text-ink-600">
              · {reviewCount} {reviewCount === 1 ? 'review' : 'reviews'}
            </span>
          </a>
        )}
        {variant && (
          <span className="text-ink-600">
            SKU <span className="text-ink-900">{variant.sku}</span>
          </span>
        )}
      </div>

      {variant && (
        <div className="mt-4">
          <Price
            now={variant.effectivePrice}
            mrp={variant.mrp}
            discountPercent={variant.discountPercent}
            size="lg"
          />
          {variant.promotion && (
            <p className="mt-1 text-sm text-wine-700">{variant.promotion.label}</p>
          )}
          {product.pricesIncludeTax && (
            <p className="text-xs text-ink-600">Inclusive of all taxes</p>
          )}
        </div>
      )}

      {product.shortDescription && (
        <p className="mt-4 text-[15px] text-ink-600">{product.shortDescription}</p>
      )}

      {variant && <VariantPicker product={product} variant={variant} onSelect={onSelect} />}

      <div className="mt-4" aria-live="polite">
        {status === 'OUT_OF_STOCK' && <p className="text-sm font-medium text-ink-600">Sold out</p>}
        {status === 'LOW_STOCK' && (
          <p className="text-sm font-medium text-warning-700">Hurry — only a few left</p>
        )}
        {status === 'IN_STOCK' && <p className="text-sm font-medium text-success-600">In stock</p>}
      </div>

      {/* The cart arrives with milestone SF-4. Until then the button is shown but cannot be used. */}
      <div className="mt-4">
        <Button size="lg" block disabled aria-describedby="cart-note">
          {status === 'OUT_OF_STOCK' ? 'Sold out' : 'Add to cart'}
        </Button>
        <p id="cart-note" className="mt-2 text-xs text-ink-600">
          Ordering is not open yet: the cart and checkout are still being built.
        </p>
      </div>

      {product.brand && (
        <p className="mt-5 text-sm text-ink-600">
          Brand: <span className="text-ink-900">{product.brand.name}</span>
        </p>
      )}
      {product.category && (
        <p className="mt-1 text-sm text-ink-600">
          Category:{' '}
          <Link
            to={`/c/${product.category.slug}`}
            className="text-wine-700 underline-offset-4 hover:underline"
          >
            {product.category.name}
          </Link>
        </p>
      )}
    </div>
  );
}
