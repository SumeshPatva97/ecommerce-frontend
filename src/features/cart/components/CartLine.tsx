import { Link } from 'react-router';

import { Media } from '@/components/ui/Media';
import { formatINR, isDiscounted } from '@/lib/money';

import type { CartLineView, LineProblem } from '../types';
import { QuantityStepper } from './QuantityStepper';

const PROBLEM_TEXT: Record<LineProblem, string> = {
  OUT_OF_STOCK: 'Sold out. Remove it to continue.',
  QUANTITY_REDUCED: 'Fewer are available than you chose; the quantity was lowered.',
  PRICE_CHANGED: 'The price of this item changed since you added it.',
  VARIANT_UNAVAILABLE: 'This option is no longer sold. Remove it to continue.',
  PRODUCT_UNAVAILABLE: 'This item is no longer sold. Remove it to continue.',
  UNKNOWN: 'Remove it to continue.',
};

type Props = {
  line: CartLineView;
  busy: boolean;
  onQuantity: (quantity: number) => void;
  onRemove: () => void;
};

export function CartLine({ line, busy, onQuantity, onRemove }: Props) {
  const buyable = line.maxPurchasable > 0;
  const name =
    line.productSlug === null ? (
      line.productName
    ) : (
      <Link to={`/p/${line.productSlug}`} className="text-ink-900 no-underline hover:text-wine-700">
        {line.productName}
      </Link>
    );

  return (
    <li className="grid grid-cols-[88px_minmax(0,1fr)] gap-4 border-b border-line-200 py-5 sm:grid-cols-[112px_minmax(0,1fr)_auto]">
      <Media src={line.imageUrl} alt={line.imageAlt ?? ''} sizes="112px" />
      <div className="min-w-0">
        <h3 className="font-body text-base font-medium leading-snug">{name}</h3>
        {/* A product without options has one variant, named "Default" by the catalogue: not worth a line. */}
        {line.variantName !== null && line.variantName.toLowerCase() !== 'default' && (
          <p className="mt-0.5 text-sm text-ink-600">{line.variantName}</p>
        )}
        {line.unitPrice !== null && (
          <p className="mt-1 text-sm tabular-nums text-ink-600">
            {formatINR(line.unitPrice)} each
            {isDiscounted(line.unitPrice, line.mrp) && line.mrp !== null && (
              <span className="ml-2 line-through">{formatINR(line.mrp)}</span>
            )}
          </p>
        )}
        {line.promotionLabel !== null && (
          <p className="mt-1 text-sm text-wine-700">{line.promotionLabel}</p>
        )}
        {line.problems.map((problem) => (
          <p key={problem} className="mt-1 text-sm font-medium text-warning-700">
            {PROBLEM_TEXT[problem]}
          </p>
        ))}
        <div className="mt-3 flex flex-wrap items-center gap-4">
          {buyable && (
            <QuantityStepper
              value={line.quantity}
              max={line.maxPurchasable}
              onChange={onQuantity}
              label={`Quantity of ${line.productName}`}
              disabled={busy}
            />
          )}
          <button
            type="button"
            onClick={onRemove}
            disabled={busy}
            aria-label={`Remove ${line.productName}`}
            className="min-h-11 text-sm text-wine-700 underline underline-offset-4 disabled:opacity-50"
          >
            Remove
          </button>
        </div>
      </div>
      <p className="col-span-2 text-right text-base font-semibold tabular-nums text-ink-900 sm:col-span-1">
        {line.lineTotal === null ? '—' : formatINR(line.lineTotal)}
      </p>
    </li>
  );
}
