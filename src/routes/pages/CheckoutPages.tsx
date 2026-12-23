import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router';

import { ErrorState } from '@/components/feedback/ErrorState';
import { FormAlert } from '@/components/feedback/FormAlert';
import { Container } from '@/components/layout/Container';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Seo } from '@/components/ui/Seo';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  checkoutDraft,
  openGateway,
  type GatewayOutcome,
  type PaymentSession,
} from '@/features/checkout';
import {
  OrderTotalsList,
  retryPayment,
  SnapshotAddress,
  useOrder,
  verifyPayment,
} from '@/features/orders';
import { isNotFound, qk } from '@/lib/apiClient';
import { toProblem } from '@/lib/forms';
import { formatINR } from '@/lib/money';

import { NotFoundContent } from './NotFoundPage';

export { AddressStep, PaymentStep, ReviewStep, ShippingStep } from '@/features/checkout';

type PlacedState = { placed?: boolean; session?: PaymentSession | null } | null;

/**
 * Arriving from "Place order": the checkout is over, so its draft goes and the cart (which the
 * API emptied) is asked for again. Done here, on the page the order led to, so that the review
 * step keeps its place-order key until this page is really open.
 */
function useOrderPlaced(): PlacedState {
  const state = useLocation().state as PlacedState;
  const queryClient = useQueryClient();
  const placed = state?.placed === true;
  useEffect(() => {
    if (!placed) return;
    checkoutDraft.clear();
    void queryClient.invalidateQueries({ queryKey: qk.cart() });
    void queryClient.invalidateQueries({ queryKey: qk.orders.all() });
  }, [placed, queryClient]);
  return state;
}

const UNPAID = ['PENDING_PAYMENT', 'PAYMENT_FAILED'];

function Frame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Container className="py-10">
      <Seo title={title} noindex />
      <div className="mx-auto max-w-2xl">{children}</div>
    </Container>
  );
}

/**
 * `/checkout/payment-status/:orderNumber` — an online order between "placed" and "paid". The
 * gateway is opened once with the session the API issued; whatever it reports is checked by the
 * API (`POST /payments/verify`), and the order itself is asked again every few seconds, because
 * the gateway also tells the server directly.
 */
export function PaymentStatusPage() {
  const { orderNumber = '' } = useParams();
  const placedState = useOrderPlaced();
  const queryClient = useQueryClient();
  const order = useOrder(orderNumber, { poll: true });
  const [outcome, setOutcome] = useState<GatewayOutcome | null>(null);
  const opened = useRef<string | null>(null);

  const verify = useMutation({
    mutationFn: (proof: Extract<GatewayOutcome, { kind: 'completed' }>) =>
      verifyPayment(
        {
          orderNumber,
          providerOrderId: proof.providerOrderId,
          providerPaymentId: proof.providerPaymentId,
          providerSignature: proof.providerSignature,
        },
        crypto.randomUUID(),
      ),
    onSettled: () => queryClient.invalidateQueries({ queryKey: qk.orders.detail(orderNumber) }),
  });
  const { mutate: verifyProof } = verify;

  const pay = (session: PaymentSession): void => {
    // One gateway window per payment attempt, also when React runs an effect twice.
    if (opened.current === session.paymentId) return;
    opened.current = session.paymentId;
    void openGateway(session).then((result) => {
      setOutcome(result);
      if (result.kind === 'completed') verifyProof(result);
    });
  };

  const retry = useMutation({
    mutationFn: () => retryPayment(orderNumber, crypto.randomUUID()),
    onSuccess: ({ payment }) => {
      void queryClient.invalidateQueries({ queryKey: qk.orders.detail(orderNumber) });
      if (payment !== null) pay(payment);
    },
  });

  const firstSession = placedState?.session ?? null;
  useEffect(() => {
    if (firstSession !== null) pay(firstSession);
    // `pay` only reads refs and stable setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstSession]);

  if (order.isPending) {
    return (
      <Frame title="Payment">
        <Skeleton className="h-40 w-full" />
      </Frame>
    );
  }
  if (order.isError) {
    return isNotFound(order.error) ? (
      <NotFoundContent title="Order not found" message="We could not find this order." />
    ) : (
      <ErrorState
        title="We could not load this order."
        error={order.error}
        onRetry={() => void order.refetch()}
      />
    );
  }

  const data = order.data;
  if (data.status === 'CANCELLED') return <Navigate to={`/orders/${orderNumber}`} replace />;
  if (!UNPAID.includes(data.status)) {
    return <Navigate to={`/checkout/confirmation/${orderNumber}`} replace />;
  }

  const failed = data.status === 'PAYMENT_FAILED';
  const noGateway = outcome === null || outcome.kind === 'unavailable';
  return (
    <Frame title="Payment">
      <h1 className="text-[clamp(1.75rem,3vw,2.5rem)]">
        {failed ? 'Your payment did not go through' : 'Your order is waiting for payment'}
      </h1>
      <p className="mt-2 text-sm text-ink-600">
        Order <span className="font-medium text-ink-900">{data.orderNumber}</span> ·{' '}
        {formatINR(data.totals.grandTotal)}
      </p>

      <div className="mt-5 space-y-3" aria-live="polite">
        {verify.isPending && <FormAlert tone="info">Checking your payment…</FormAlert>}
        {verify.isError && <FormAlert problem={toProblem(verify.error)} />}
        {!failed && outcome?.kind === 'dismissed' && (
          <FormAlert tone="info">
            The payment window was closed before the payment was made. Nothing has been charged.
          </FormAlert>
        )}
        {!failed && noGateway && !verify.isPending && (
          <FormAlert tone="info">
            Online payment is not connected on this site yet, so this order cannot be paid here.
            Nothing has been charged. The order is saved and stays unpaid.
          </FormAlert>
        )}
        {failed && (
          <FormAlert>
            Nothing has been charged for this order. You can try the payment again.
          </FormAlert>
        )}
        {retry.isError && <FormAlert problem={toProblem(retry.error)} />}
      </div>

      {!failed && (
        <p className="mt-4 text-sm text-ink-600">
          This page checks for your payment every few seconds and moves on by itself once it has
          arrived.
        </p>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        {data.actions.canRetryPayment && (failed || outcome?.kind === 'dismissed') && (
          <Button disabled={retry.isPending || verify.isPending} onClick={() => retry.mutate()}>
            {retry.isPending ? 'Starting…' : 'Try payment again'}
          </Button>
        )}
        <Link to={`/orders/${orderNumber}`} className={buttonClasses({ variant: 'secondary' })}>
          View order
        </Link>
      </div>
    </Frame>
  );
}

/** `/checkout/confirmation/:orderNumber` — shown for an order that is placed and not unpaid. */
export function ConfirmationPage() {
  const { orderNumber = '' } = useParams();
  useOrderPlaced();
  const order = useOrder(orderNumber);

  if (order.isPending) {
    return (
      <Frame title="Order placed">
        <Skeleton className="h-40 w-full" />
      </Frame>
    );
  }
  if (order.isError) {
    return isNotFound(order.error) ? (
      <NotFoundContent title="Order not found" message="We could not find this order." />
    ) : (
      <ErrorState
        title="We could not load this order."
        error={order.error}
        onRetry={() => void order.refetch()}
      />
    );
  }
  const data = order.data;
  // An unpaid online order is not a confirmed order: it belongs on the payment page.
  if (data.paymentMethod === 'ONLINE' && UNPAID.includes(data.status)) {
    return <Navigate to={`/checkout/payment-status/${orderNumber}`} replace />;
  }
  if (data.status === 'CANCELLED') return <Navigate to={`/orders/${orderNumber}`} replace />;

  return (
    <Frame title="Order placed">
      <h1 className="text-[clamp(1.75rem,3vw,2.5rem)]">Thank you — your order is placed</h1>
      <p className="mt-2 text-sm text-ink-600">
        Order number <span className="font-medium text-ink-900">{data.orderNumber}</span>. We have
        sent the details to your email address.
      </p>
      {data.paymentMethod === 'COD' && (
        <FormAlert tone="info" className="mt-4">
          Please keep {formatINR(data.totals.grandTotal)} ready in cash for when your order arrives.
        </FormAlert>
      )}
      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        <section aria-labelledby="deliver-to">
          <h2 id="deliver-to" className="mb-2 text-xl">
            Delivering to
          </h2>
          <SnapshotAddress address={data.shippingAddress} />
        </section>
        <section aria-labelledby="order-total" className="rounded-sm bg-blush-50 p-5">
          <h2 id="order-total" className="mb-2 text-xl">
            Order total
          </h2>
          <OrderTotalsList order={data} />
        </section>
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to={`/orders/${orderNumber}`} className={buttonClasses()}>
          View order
        </Link>
        <Link to="/" className={buttonClasses({ variant: 'secondary' })}>
          Continue shopping
        </Link>
      </div>
    </Frame>
  );
}
