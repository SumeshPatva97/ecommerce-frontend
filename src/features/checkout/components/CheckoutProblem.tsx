import { Link } from 'react-router';

import { FormAlert } from '@/components/feedback/FormAlert';
import { isApiError } from '@/lib/apiClient';
import { toProblem } from '@/lib/forms';

const linkClass = 'font-medium text-wine-700 underline underline-offset-4';

/**
 * A refusal of the quote or of the order, with the way out that fits it: the cart for stock and
 * quantity problems, the earlier step for a choice that no longer holds.
 */
export function CheckoutProblem({ error }: { error: unknown }) {
  const problem = toProblem(error);
  const codes = isApiError(error)
    ? [error.code, ...error.details.map((detail) => detail.code ?? '')]
    : [];
  const has = (...wanted: string[]): boolean => wanted.some((code) => codes.includes(code));
  let way = null;
  if (has('INSUFFICIENT_STOCK', 'MAX_QTY_PER_LINE', 'CART_EMPTY', 'TAX_NOT_CONFIGURED')) {
    way = (
      <Link to="/cart" className={linkClass}>
        Review your cart
      </Link>
    );
  } else if (has('SHIPPING_METHOD_UNAVAILABLE')) {
    way = (
      <Link to="/checkout/shipping" className={linkClass}>
        Choose a delivery option
      </Link>
    );
  } else if (has('PINCODE_NOT_SERVICEABLE') || (isApiError(error) && error.status === 404)) {
    way = (
      <Link to="/checkout/address" className={linkClass}>
        Choose another address
      </Link>
    );
  } else if (has('COD_NOT_AVAILABLE', 'ONLINE_NOT_AVAILABLE')) {
    way = (
      <Link to="/checkout/payment" className={linkClass}>
        Choose another way to pay
      </Link>
    );
  }
  return (
    <FormAlert problem={problem}>
      {way !== null && <span className="mt-1 block">{way}</span>}
    </FormAlert>
  );
}
