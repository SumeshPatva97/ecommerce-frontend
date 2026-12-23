import { cn } from '@/lib/cn';
import { formatINR, toPaise } from '@/lib/money';
import type { Money } from '@/types/api';

import { statusLabel, type AddressSnapshot, type OrderDetail, type OrderStatus } from '../types';

const QUIET: readonly string[] = ['CANCELLED', 'RETURNED', 'PAYMENT_FAILED'];
const WAITING: readonly string[] = [
  'PENDING_PAYMENT',
  'CANCELLATION_REQUESTED',
  'RETURN_REQUESTED',
];

export function StatusBadge({ status }: { status: OrderStatus | string }) {
  return (
    <span
      className={cn(
        'inline-block rounded-full px-3 py-1 text-xs font-semibold',
        QUIET.includes(status)
          ? 'bg-line-200 text-ink-900'
          : WAITING.includes(status)
            ? 'bg-warning-50 text-warning-700'
            : 'bg-success-50 text-success-800',
      )}
    >
      {statusLabel(status)}
    </span>
  );
}

/** An address as it was written on the order. Shows only what the snapshot holds. */
export function SnapshotAddress({ address }: { address: AddressSnapshot | null }) {
  if (address === null) return <p className="text-sm text-ink-600">Not recorded.</p>;
  const cityLine = [address.city, address.stateName, address.pincode].filter(Boolean).join(', ');
  return (
    <address className="text-sm not-italic leading-relaxed text-ink-900">
      {address.fullName && <span className="font-medium">{address.fullName}</span>}
      {[address.line1, address.line2, address.landmark, cityLine].filter(Boolean).map((line) => (
        <span key={line} className="block">
          {line}
        </span>
      ))}
      {address.phone && <span className="block text-ink-600">Mobile: {address.phone}</span>}
    </address>
  );
}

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

const positive = (value: Money): boolean => (toPaise(value) ?? 0) > 0;

/** The amounts stored on the order. */
export function OrderTotalsList({ order }: { order: OrderDetail }) {
  const t = order.totals;
  const delivery = (toPaise(t.shippingCharge) ?? 0) - (toPaise(t.shippingDiscount) ?? 0);
  return (
    <dl>
      <Row label="Subtotal" value={formatINR(t.subtotal)} />
      {positive(t.itemDiscountTotal) && (
        <Row label="Offer savings" value={`− ${formatINR(t.itemDiscountTotal)}`} />
      )}
      {positive(t.couponDiscountTotal) && (
        <Row
          label={order.couponCode ? `Coupon ${order.couponCode}` : 'Coupon savings'}
          value={`− ${formatINR(t.couponDiscountTotal)}`}
        />
      )}
      <Row label="Delivery" value={delivery <= 0 ? 'Free' : formatINR(t.shippingCharge)} />
      {delivery > 0 && positive(t.shippingDiscount) && (
        <Row label="Delivery discount" value={`− ${formatINR(t.shippingDiscount)}`} />
      )}
      {positive(t.codCharge) && <Row label="Cash on delivery fee" value={formatINR(t.codCharge)} />}
      {!t.pricesIncludeTax && positive(t.taxTotal) && (
        <Row label="Tax" value={formatINR(t.taxTotal)} />
      )}
      <div className="mt-2 border-t border-line-200 pt-2">
        <Row label="Order total" value={formatINR(t.grandTotal)} strong />
      </div>
      {t.pricesIncludeTax && positive(t.taxTotal) && (
        <p className="mt-1 text-xs text-ink-600">
          Inclusive of all taxes ({formatINR(t.taxTotal)}).
        </p>
      )}
      {positive(t.refundedTotal) && <Row label="Refunded" value={formatINR(t.refundedTotal)} />}
    </dl>
  );
}
