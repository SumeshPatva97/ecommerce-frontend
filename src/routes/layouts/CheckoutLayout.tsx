import { Link, Navigate, Outlet } from 'react-router';

import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Container } from '@/components/layout/Container';
import { buttonClasses } from '@/components/ui/Button';
import { Seo } from '@/components/ui/Seo';
import { Skeleton } from '@/components/ui/Skeleton';
import { CheckoutSteps, useCheckout } from '@/features/checkout';

const BLOCKING = ['OUT_OF_STOCK', 'VARIANT_UNAVAILABLE', 'PRODUCT_UNAVAILABLE', 'UNKNOWN'];

/**
 * Frame of the four checkout steps (D-22). Checkout works on the customer's server cart: with
 * nothing in it there is nothing to check out, and a line that cannot be bought is sorted out
 * in the cart first.
 */
export function CheckoutLayout() {
  const { cart, completed } = useCheckout();
  let body;
  if (cart.isPending) {
    body = <Skeleton className="h-48 w-full" />;
  } else if (cart.isError) {
    body = (
      <ErrorState title="We could not load your cart." error={cart.error} onRetry={cart.refetch} />
    );
  } else if (cart.lines.length === 0) {
    body = (
      <EmptyState
        title="Your cart is empty"
        action={
          <Link to="/" className={buttonClasses({ variant: 'secondary' })}>
            Continue shopping
          </Link>
        }
      >
        Add something to your cart to check out.
      </EmptyState>
    );
  } else if (cart.lines.some((line) => line.problems.some((p) => BLOCKING.includes(p)))) {
    return <Navigate to="/cart" replace />;
  } else {
    body = (
      <>
        <CheckoutSteps completed={completed} />
        <div className="mt-6 max-w-2xl">
          <Outlet />
        </div>
      </>
    );
  }
  return (
    <Container className="py-8">
      <Seo title="Checkout" noindex />
      <h1 className="mb-4 text-[clamp(1.75rem,3vw,2.5rem)]">Checkout</h1>
      {body}
    </Container>
  );
}
