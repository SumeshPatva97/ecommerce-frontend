import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { FormAlert } from '@/components/feedback/FormAlert';
import { Container } from '@/components/layout/Container';
import { buttonClasses } from '@/components/ui/Button';
import { Seo } from '@/components/ui/Seo';
import { Skeleton } from '@/components/ui/Skeleton';
import { CartLine, CartSummary, CouponBox, useCart, useCartActions } from '@/features/cart';
import { toProblem } from '@/lib/forms';

const WARNING_TEXT: Record<string, string> = {
  COUPON_REMOVED: 'Your coupon no longer applies to this cart and was removed.',
  ITEM_SKIPPED: 'An item you had chosen earlier could not be added: it is no longer available.',
  QUANTITY_REDUCED: 'Some quantities were lowered to what is available.',
};

/** `/cart` — the same page for a guest (lines kept in this browser) and a signed-in customer. */
export function CartPage() {
  const cart = useCart();
  const { setQuantity, remove } = useCartActions();
  const failure = setQuantity.error ?? remove.error;
  const warnings = [...new Set(cart.warnings.map((w) => WARNING_TEXT[w.code]).filter(Boolean))];

  let body;
  if (cart.isPending) {
    body = (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
      </div>
    );
  } else if (cart.isError && cart.lines.length === 0) {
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
        Pieces you add to your cart will wait for you here.
      </EmptyState>
    );
  } else {
    body = (
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div>
          {warnings.map((text) => (
            <FormAlert key={text} tone="info" className="mb-3">
              {text}
            </FormAlert>
          ))}
          {failure != null && <FormAlert className="mb-3" problem={toProblem(failure)} />}
          <ul aria-label="Items in your cart" className="border-t border-line-200">
            {cart.lines.map((line) => (
              <CartLine
                key={line.key}
                line={line}
                busy={
                  (setQuantity.isPending && setQuantity.variables.key === line.key) ||
                  (remove.isPending && remove.variables === line.key)
                }
                onQuantity={(quantity) =>
                  setQuantity.mutate(
                    { key: line.key, quantity, max: line.maxPurchasable },
                    // A refusal usually means the cart on screen is out of date.
                    { onError: cart.refetch },
                  )
                }
                onRemove={() => remove.mutate(line.key, { onError: cart.refetch })}
              />
            ))}
          </ul>
        </div>
        <div className="space-y-4 lg:sticky lg:top-40">
          {cart.mode === 'server' && <CouponBox coupon={cart.coupon} />}
          <CartSummary cart={cart} />
        </div>
      </div>
    );
  }

  return (
    <Container className="py-8">
      <Seo title="Your cart" noindex />
      <h1 className="mb-6 text-[clamp(1.75rem,3vw,2.5rem)]">Your cart</h1>
      {body}
    </Container>
  );
}
