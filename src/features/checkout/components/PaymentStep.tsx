import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';

import { FormAlert } from '@/components/feedback/FormAlert';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';

import { formatINR } from '@/lib/money';

import { useCheckoutSummary } from '../api/checkoutQueries';
import { checkoutDraft } from '../draft';
import type { CheckoutSummary, PaymentMethod } from '../types';
import { STEPS, useCheckout } from '../useCheckout';
import { CheckoutProblem } from './CheckoutProblem';
import { Choice } from './Choice';

const linkClass = 'font-medium text-wine-700 underline underline-offset-4';

const COD_REASONS: Record<string, string> = {
  COD_DISABLED: 'Not offered at the moment.',
  COD_NOT_SUPPORTED: 'Not offered with the delivery option you chose.',
  COD_NOT_SERVICEABLE: 'Not offered for your pincode.',
};

function codReason(cod: CheckoutSummary['paymentMethods'][number]): string {
  if (cod.reason === 'COD_LIMIT_EXCEEDED' && cod.maxAmount !== undefined) {
    return `Only for orders up to ${formatINR(cod.maxAmount)}.`;
  }
  return COD_REASONS[cod.reason ?? ''] ?? 'Not offered for this order.';
}

/** Step 3: how to pay. The API says which ways are open for this address and delivery. */
export function PaymentStep() {
  const { draft, addresses, address, cartVersion, completed } = useCheckout();
  const navigate = useNavigate();
  const [picked, setPicked] = useState<PaymentMethod | null>(null);
  const ready = address !== null && draft.shippingMethodId !== undefined;
  const summary = useCheckoutSummary(
    ready
      ? {
          shippingAddressId: address.id,
          shippingMethodId: draft.shippingMethodId,
          paymentMethod: 'ONLINE',
        }
      : null,
    cartVersion,
  );

  if (addresses.isPending) return <Skeleton className="h-32 w-full" />;
  if (!ready) return <Navigate to={STEPS[Math.min(completed, 1)]?.path ?? '/cart'} replace />;
  if (summary.isPending) return <Skeleton className="h-32 w-full" />;
  if (summary.isError) return <CheckoutProblem error={summary.error} />;

  const options = summary.data.paymentMethods;
  const open = (method: PaymentMethod | null | undefined): PaymentMethod | undefined =>
    options.find((o) => o.method === method && o.available)?.method;
  const selected =
    open(picked) ?? open(draft.paymentMethod) ?? options.find((o) => o.available)?.method;
  const cod = options.find((o) => o.method === 'COD');
  const online = open('ONLINE') !== undefined;

  return (
    <section aria-labelledby="step-title">
      <h2 id="step-title" className="mb-4 text-2xl">
        Payment
      </h2>
      <div role="radiogroup" aria-labelledby="step-title" className="space-y-3">
        {online && (
          <Choice
            name="payment-method"
            value="ONLINE"
            checked={selected === 'ONLINE'}
            onChange={() => setPicked('ONLINE')}
          >
            <span className="block text-sm font-medium text-ink-900">Pay online</span>
            <span className="block text-sm text-ink-600">
              You pay on a secure payment page after you place the order.
            </span>
          </Choice>
        )}
        {cod !== undefined && (
          <Choice
            name="payment-method"
            value="COD"
            checked={selected === 'COD'}
            disabled={!cod.available}
            onChange={() => setPicked('COD')}
          >
            <span className="block text-sm font-medium text-ink-900">Cash on delivery</span>
            <span className="block text-sm text-ink-600">
              {cod.available ? 'Pay in cash when your order arrives.' : codReason(cod)}
            </span>
          </Choice>
        )}
      </div>
      {selected === undefined && (
        <FormAlert tone="info" className="mt-4">
          There is no way to pay for this order as it is now. You can{' '}
          <Link to="/cart" className={linkClass}>
            change your cart
          </Link>
          ,{' '}
          <Link to="/checkout/address" className={linkClass}>
            choose another address
          </Link>{' '}
          or{' '}
          <Link to="/checkout/shipping" className={linkClass}>
            another delivery option
          </Link>
          .
        </FormAlert>
      )}
      <div className="mt-6">
        <Button
          size="lg"
          disabled={selected === undefined}
          onClick={() => {
            if (selected === undefined) return;
            checkoutDraft.choose({ paymentMethod: selected });
            void navigate('/checkout/review');
          }}
        >
          Review your order
        </Button>
      </div>
    </section>
  );
}
