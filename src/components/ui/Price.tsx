import { cn } from '@/lib/cn';
import { formatINR, isDiscounted } from '@/lib/money';
import type { Money } from '@/types/api';

type Props = {
  /** The price the customer pays, as the API sent it. */
  now: Money;
  mrp?: Money | null;
  /** Shown as sent; the storefront does not work out a discount itself. */
  discountPercent?: number;
  /** "From" in front of the price, for a product whose variants differ in price. */
  from?: boolean;
  size?: 'md' | 'lg';
  className?: string;
};

export function Price({
  now,
  mrp,
  discountPercent = 0,
  from = false,
  size = 'md',
  className,
}: Props) {
  const showMrp = isDiscounted(now, mrp);
  const large = size === 'lg';
  return (
    <div className={cn('flex flex-wrap items-baseline gap-2 tabular-nums', className)}>
      {from && <span className="text-xs text-ink-600">From</span>}
      <span className={cn('font-semibold text-ink-900', large ? 'text-[26px]' : 'text-base')}>
        {formatINR(now)}
      </span>
      {showMrp && mrp && (
        <span className={cn('text-ink-600 line-through', large ? 'text-base' : 'text-[13px]')}>
          <span className="sr-only">MRP </span>
          {formatINR(mrp)}
        </span>
      )}
      {showMrp && discountPercent > 0 && (
        <span className={cn('font-medium text-success-600', large ? 'text-base' : 'text-[13px]')}>
          {discountPercent}% off
        </span>
      )}
    </div>
  );
}
