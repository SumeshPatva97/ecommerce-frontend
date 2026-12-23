import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';

import { ErrorState } from '@/components/feedback/ErrorState';
import { FormAlert } from '@/components/feedback/FormAlert';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatINR } from '@/lib/money';

import { useShippingMethods } from '../api/checkoutQueries';
import { checkoutDraft } from '../draft';
import type { ShippingMethod } from '../types';
import { useCheckout } from '../useCheckout';
import { Choice } from './Choice';

function eta({ min, max }: ShippingMethod['estimatedDays']): string | null {
  if (min === null || max === null) return null;
  return min === max ? `Arrives in ${min} days` : `Arrives in ${min}–${max} days`;
}

const priceOf = (method: ShippingMethod): string =>
  method.quote === undefined
    ? formatINR(method.charge)
    : method.quote.isFree
      ? 'Free'
      : formatINR(method.quote.payable);

/** Step 2: how the order travels. Only methods that serve the chosen pincode are offered. */
export function ShippingStep() {
  const { cart, draft, addresses, address } = useCheckout();
  const navigate = useNavigate();
  const [picked, setPicked] = useState<string | null>(null);
  const methods = useShippingMethods(address?.pincode, cart.totals?.estimatedTotal);

  if (addresses.isPending) return <Skeleton className="h-32 w-full" />;
  if (address === null) return <Navigate to="/checkout/address" replace />;
  if (methods.isPending) return <Skeleton className="h-32 w-full" />;
  if (methods.isError) {
    return (
      <ErrorState
        title="We could not load the delivery options."
        error={methods.error}
        onRetry={() => void methods.refetch()}
      />
    );
  }

  const list = methods.data.methods;
  const known = (id: string | null | undefined): string | undefined =>
    list.find((m) => m.id === id)?.id;
  const selected = known(picked) ?? known(draft.shippingMethodId) ?? list[0]?.id;

  return (
    <section aria-labelledby="step-title">
      <h2 id="step-title" className="mb-1 text-2xl">
        Delivery
      </h2>
      <p className="mb-4 text-sm text-ink-600">
        To {address.city} {address.pincode}.{' '}
        <Link to="/checkout/address" className="text-wine-700 underline underline-offset-4">
          Change address
        </Link>
      </p>
      {list.length === 0 ? (
        <FormAlert tone="info">
          {methods.data.serviceable === false
            ? `We do not deliver to ${address.pincode} yet. Please choose another address.`
            : 'No delivery option is available right now. Please try again a little later.'}
        </FormAlert>
      ) : (
        <div role="radiogroup" aria-labelledby="step-title" className="space-y-3">
          {list.map((method) => (
            <Choice
              key={method.id}
              name="shipping-method"
              value={method.id}
              checked={method.id === selected}
              onChange={setPicked}
              aside={priceOf(method)}
            >
              <span className="block text-sm font-medium text-ink-900">{method.name}</span>
              {method.description && (
                <span className="block text-sm text-ink-600">{method.description}</span>
              )}
              {eta(method.estimatedDays) !== null && (
                <span className="block text-sm text-ink-600">{eta(method.estimatedDays)}</span>
              )}
            </Choice>
          ))}
        </div>
      )}
      <div className="mt-6">
        <Button
          size="lg"
          disabled={selected === undefined}
          onClick={() => {
            if (selected === undefined) return;
            checkoutDraft.choose({ shippingMethodId: selected });
            void navigate('/checkout/payment');
          }}
        >
          Continue to payment
        </Button>
      </div>
    </section>
  );
}
