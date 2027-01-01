import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';

import { FormAlert } from '@/components/feedback/FormAlert';
import { Button } from '@/components/ui/Button';
import { CheckboxField } from '@/components/ui/Field';
import { Skeleton } from '@/components/ui/Skeleton';
import { AddressLines } from '@/features/account';
import { isApiError, qk } from '@/lib/apiClient';
import { formatINR } from '@/lib/money';

import { placeOrder } from '../api/checkoutApi';
import { useCheckoutSummary } from '../api/checkoutQueries';
import { checkoutDraft } from '../draft';
import type { PlaceOrderInput } from '../types';
import { STEPS, useCheckout } from '../useCheckout';
import { CheckoutProblem } from './CheckoutProblem';
import { QuoteTotals } from './QuoteTotals';

const NOTE_MAX = 500;
const change = 'text-sm text-wine-700 underline underline-offset-4';

function Block({ title, to, children }: { title: string; to: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-line-200 py-4">
      <div className="mb-1 flex items-baseline justify-between gap-4">
        <h3 className="font-body text-sm font-semibold uppercase tracking-label text-ink-600">
          {title}
        </h3>
        <Link to={to} className={change} aria-label={`Change ${title.toLowerCase()}`}>
          Change
        </Link>
      </div>
      {children}
    </div>
  );
}

/**
 * Step 4: everything that will be charged, then "Place order". The order is placed against the
 * quote on screen (`quoteHash`): if a price or the stock moved since, the API refuses and the
 * new quote is shown instead of charging something the customer did not see.
 */
export function ReviewStep() {
  const { draft, addresses, address, cartVersion, completed } = useCheckout();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const noteId = useId();
  const [note, setNote] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [termsError, setTermsError] = useState<string | undefined>(undefined);
  const [changed, setChanged] = useState(false);

  const request =
    address !== null && draft.shippingMethodId !== undefined && draft.paymentMethod !== undefined
      ? {
          shippingAddressId: address.id,
          shippingMethodId: draft.shippingMethodId,
          paymentMethod: draft.paymentMethod,
        }
      : null;
  const summary = useCheckoutSummary(request, cartVersion);

  const place = useMutation({
    mutationFn: (input: PlaceOrderInput) => placeOrder(input, checkoutDraft.attemptKey()),
    onSuccess: (placed) => {
      // The draft and the cart are left as they are until the next page has opened: pressing
      // the button again before that repeats the same key and gets this same order back.
      const { orderNumber } = placed.order;
      const cashOnDelivery = placed.order.paymentMethod === 'COD';
      void navigate(
        cashOnDelivery
          ? `/checkout/confirmation/${orderNumber}`
          : `/checkout/payment-status/${orderNumber}`,
        { replace: true, state: { placed: true, session: placed.payment } },
      );
    },
    onError: (error) => {
      // No answer at all (network, timeout): the order may or may not exist, so the key stays
      // and the next press repeats the same attempt. Any answer from the API ends the attempt.
      if (!isApiError(error) || error.status === 0) return;
      checkoutDraft.endAttempt();
      if (error.code === 'PRICE_CHANGED') {
        setChanged(true);
        void summary.refetch();
      }
      void queryClient.invalidateQueries({ queryKey: qk.cart() });
    },
  });

  if (addresses.isPending) return <Skeleton className="h-48 w-full" />;
  if (request === null || address === null) {
    return <Navigate to={STEPS[completed]?.path ?? '/cart'} replace />;
  }
  if (summary.isPending) return <Skeleton className="h-48 w-full" />;
  if (summary.isError) return <CheckoutProblem error={summary.error} />;

  const quote = summary.data;
  // The way to pay chosen earlier may have been closed since (e.g. online payment switched off).
  if (quote.paymentMethods.some((o) => o.method === request.paymentMethod && !o.available)) {
    return <Navigate to="/checkout/payment" replace />;
  }
  const unanswered = place.isError && (!isApiError(place.error) || place.error.status === 0);
  const priceChanged = isApiError(place.error) && place.error.code === 'PRICE_CHANGED';

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    if (!accepted) {
      setTermsError('Please accept the terms to place the order.');
      return;
    }
    setChanged(false);
    const customerNote = note.trim();
    place.mutate({
      ...request,
      quoteHash: quote.quoteHash,
      ...(customerNote === '' ? {} : { customerNote }),
      acceptTerms: true,
    });
  };

  return (
    <form onSubmit={submit} noValidate aria-labelledby="step-title">
      <h2 id="step-title" className="mb-2 text-2xl">
        Review your order
      </h2>

      {changed && (
        <FormAlert tone="info" className="mb-3">
          Prices or availability changed while you were checking out. The amounts below are the
          current ones — please look them over and place the order again.
        </FormAlert>
      )}
      {place.isError && !priceChanged && !unanswered && <CheckoutProblem error={place.error} />}
      {unanswered && (
        <FormAlert>
          We could not confirm that your order was placed. Press &ldquo;Place order&rdquo; again —
          it cannot create a second order.
        </FormAlert>
      )}
      {quote.issues.some((issue) => issue.code === 'SERVICEABILITY_UNVERIFIED') && (
        <FormAlert tone="info" className="mb-3">
          We could not check delivery to your pincode just now. If we cannot deliver, we will
          contact you.
        </FormAlert>
      )}

      <Block title="Delivery address" to="/checkout/address">
        <AddressLines address={address} />
      </Block>
      <Block title="Delivery" to="/checkout/shipping">
        <p className="text-sm text-ink-900">
          {quote.shipping.methodName}
          {quote.shipping.estimatedDelivery !== null && (
            <span className="text-ink-600">
              {' '}
              · {quote.shipping.estimatedDelivery.minDays}–
              {quote.shipping.estimatedDelivery.maxDays} days
            </span>
          )}
        </p>
      </Block>
      <Block title="Payment" to="/checkout/payment">
        <p className="text-sm text-ink-900">
          {request.paymentMethod === 'COD' ? 'Cash on delivery' : 'Pay online'}
        </p>
      </Block>

      <h3 className="mb-1 mt-5 font-body text-sm font-semibold uppercase tracking-label text-ink-600">
        Items
      </h3>
      <ul aria-label="Items in this order" className="border-b border-line-200">
        {quote.lines.map((line) => (
          <li key={line.cartItemId} className="flex items-baseline justify-between gap-4 py-2">
            <span className="min-w-0 text-sm text-ink-900">
              {line.productName}
              {line.variantName.toLowerCase() !== 'default' && (
                <span className="text-ink-600"> · {line.variantName}</span>
              )}
              <span className="text-ink-600"> × {line.quantity}</span>
            </span>
            <span className="shrink-0 text-sm tabular-nums text-ink-900">
              {formatINR(line.netLineValue)}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-4 rounded-sm bg-blush-50 p-5">
        <QuoteTotals summary={quote} />
      </div>

      <div className="mt-5">
        <label htmlFor={noteId} className="mb-1 block text-sm font-medium text-ink-900">
          Note for us <span className="font-normal text-ink-600">(optional)</span>
        </label>
        <textarea
          id={noteId}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={NOTE_MAX}
          rows={3}
          className="w-full rounded-sm border border-line-400 bg-white px-3 py-2 text-base text-ink-900"
        />
      </div>

      <CheckboxField
        className="mt-4"
        checked={accepted}
        onChange={(event) => {
          setAccepted(event.target.checked);
          setTermsError(undefined);
        }}
        error={termsError}
        label={
          <>
            I agree to the{' '}
            <Link
              to="/pages/terms-and-conditions"
              target="_blank"
              className="underline underline-offset-4"
            >
              terms of use
            </Link>{' '}
            and the{' '}
            <Link
              to="/pages/cancellation-refund-policy"
              target="_blank"
              className="underline underline-offset-4"
            >
              cancellation and refund policy
            </Link>
            .
          </>
        }
      />

      <div className="mt-6">
        <Button type="submit" size="lg" block disabled={place.isPending || summary.isFetching}>
          {place.isPending
            ? 'Placing your order…'
            : `Place order · ${formatINR(quote.totals.grandTotal)}`}
        </Button>
      </div>
    </form>
  );
}
