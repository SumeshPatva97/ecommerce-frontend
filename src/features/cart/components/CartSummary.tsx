import { Link } from 'react-router';

import { buttonClasses } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { formatINR, toPaise } from '@/lib/money';
import { loginUrl } from '@/lib/returnTo';
import type { Money } from '@/types/api';

import type { CartView } from '../api/cartQueries';
import { BLOCKING } from '../types';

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

/**
 * What the cart comes to, and the way on. For a signed-in customer every amount is the API's.
 * For a guest there is one indicative subtotal — coupons, delivery and the binding total need
 * the server cart, so the way on is to sign in (the lines come along).
 */
export function CartSummary({ cart }: { cart: CartView }) {
  const blocked = cart.lines.some((line) => line.problems.some((p) => BLOCKING.includes(p)));
  const action = cn(buttonClasses({ size: 'lg', block: true }), 'mt-4');

  return (
    <section aria-labelledby="cart-summary-title" className="rounded-sm bg-blush-50 p-5">
      <h2 id="cart-summary-title" className="mb-3 text-xl">
        Order summary
      </h2>
      {cart.totals !== null ? (
        <dl>
          <Row label="Subtotal" value={formatINR(cart.totals.subtotal)} />
          {positive(cart.totals.itemDiscountTotal) && (
            <Row label="Offer savings" value={`− ${formatINR(cart.totals.itemDiscountTotal)}`} />
          )}
          {positive(cart.totals.couponDiscountTotal) && (
            <Row label="Coupon savings" value={`− ${formatINR(cart.totals.couponDiscountTotal)}`} />
          )}
          <Row label="Delivery" value="Calculated at checkout" />
          <div className="mt-2 border-t border-line-200 pt-2">
            <Row label="Estimated total" value={formatINR(cart.totals.estimatedTotal)} strong />
          </div>
          {cart.totals.pricesIncludeTax && (
            <p className="mt-1 text-xs text-ink-600">
              Inclusive of all taxes (about {formatINR(cart.totals.estimatedTaxIncluded)}).
            </p>
          )}
        </dl>
      ) : (
        <dl>
          <Row
            label="Subtotal"
            value={cart.indicativeSubtotal === null ? '—' : formatINR(cart.indicativeSubtotal)}
            strong
          />
          <p className="mt-1 text-xs text-ink-600">
            Today&rsquo;s prices. Offers, coupons and delivery are worked out once you sign in.
          </p>
        </dl>
      )}

      {blocked && (
        <p role="status" className="mt-3 text-sm font-medium text-warning-700">
          Remove the items that can no longer be bought to continue.
        </p>
      )}
      {cart.mode === 'guest' ? (
        <Link to={loginUrl('/cart')} className={action}>
          Sign in to check out
        </Link>
      ) : blocked ? (
        <span className={cn(action, 'cursor-not-allowed opacity-45')} aria-disabled="true">
          Checkout
        </span>
      ) : (
        <Link to="/checkout" className={action}>
          Checkout
        </Link>
      )}
      <Link
        to="/"
        className="mt-3 block text-center text-sm text-wine-700 underline underline-offset-4"
      >
        Continue shopping
      </Link>
    </section>
  );
}
