import { cn } from '@/lib/cn';
import { formatINR, toPaise } from '@/lib/money';
import type { Money } from '@/types/api';

import type { CheckoutSummary } from '../types';

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div
      className={cn(
        'flex items-baseline justify-between gap-4 py-1.5',
        strong ? 'text-base font-semibold text-ink-900' : 'text-sm text-ink-600',
      )}
    >
      <dt>{label}</dt>
      <dd className="tabular-nums text-ink-900">{value}</dd>
    </div>
  );
}

const positive = (value: Money | undefined): value is Money =>
  value !== undefined && (toPaise(value) ?? 0) > 0;
const nonZero = (value: Money): boolean => !/^-?0+(\.0+)?$/.test(value);

/** The amounts of the binding quote, exactly as the API worked them out. */
export function QuoteTotals({ summary }: { summary: CheckoutSummary }) {
  const t = summary.totals;
  const delivery = (toPaise(t.shippingCharge) ?? 0) - (toPaise(t.shippingDiscount) ?? 0);
  return (
    <dl>
      <Row label="Subtotal" value={formatINR(t.subtotal)} />
      {positive(t.itemDiscountTotal) && (
        <Row label="Offer savings" value={`− ${formatINR(t.itemDiscountTotal)}`} />
      )}
      {positive(t.couponDiscountTotal) && (
        <Row
          label={summary.coupon ? `Coupon ${summary.coupon.code}` : 'Coupon savings'}
          value={`− ${formatINR(t.couponDiscountTotal)}`}
        />
      )}
      <Row
        label={`Delivery (${summary.shipping.methodName})`}
        value={delivery <= 0 ? 'Free' : formatINR(t.shippingCharge)}
      />
      {delivery > 0 && positive(t.shippingDiscount) && (
        <Row label="Delivery discount" value={`− ${formatINR(t.shippingDiscount)}`} />
      )}
      {positive(t.codCharge) && <Row label="Cash on delivery fee" value={formatINR(t.codCharge)} />}
      {!summary.pricesIncludeTax && positive(t.taxTotal) && (
        <Row label="Tax" value={formatINR(t.taxTotal)} />
      )}
      {nonZero(t.roundOff) && <Row label="Rounding" value={t.roundOff} />}
      <div className="mt-2 border-t border-line-200 pt-2">
        <Row label="Total to pay" value={formatINR(t.grandTotal)} strong />
      </div>
      {summary.pricesIncludeTax && positive(t.taxTotal) && (
        <p className="mt-1 text-xs text-ink-600">
          Inclusive of all taxes ({formatINR(t.taxTotal)}).
        </p>
      )}
      {positive(t.youSave) && (
        <p className="mt-1 text-sm font-medium text-success-600">
          You save {formatINR(t.youSave)} on this order.
        </p>
      )}
    </dl>
  );
}
