import { useAddresses } from '@/features/account';
import { useCart } from '@/features/cart';

import { useCheckoutDraft } from './draft';

export const STEPS = [
  { path: '/checkout/address', label: 'Address' },
  { path: '/checkout/shipping', label: 'Delivery' },
  { path: '/checkout/payment', label: 'Payment' },
  { path: '/checkout/review', label: 'Review' },
] as const;

/** What every checkout step works with: the cart, the choices so far and the address book. */
export function useCheckout() {
  const cart = useCart();
  const draft = useCheckoutDraft();
  const addresses = useAddresses();
  const address = addresses.data?.find((a) => a.id === draft.addressId) ?? null;
  // Changes whenever the cart does, so a quote is never reused for another cart.
  const cartVersion = `${cart.lines.map((l) => `${l.key}x${l.quantity}`).join(',')}|${cart.coupon?.code ?? ''}`;
  /** How many steps are done: the earliest incomplete step is `STEPS[completed]`. */
  const completed =
    address === null
      ? 0
      : draft.shippingMethodId === undefined
        ? 1
        : draft.paymentMethod === undefined
          ? 2
          : 3;
  return { cart, draft, addresses, address, cartVersion, completed };
}
