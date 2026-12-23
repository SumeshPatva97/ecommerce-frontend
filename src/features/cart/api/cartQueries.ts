import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';

import { qk, STALE } from '@/lib/apiClient';
import { multiplyMoney, sumMoney } from '@/lib/money';
import { useSessionStore } from '@/stores/sessionStore';
import type { Money } from '@/types/api';

import { guestCart, useGuestLines, type GuestLine } from '../guestCart';
import type { Cart, CartLineView, CartTotals, GuestCartProduct, LineProblem } from '../types';
import {
  addCartItem,
  applyCoupon,
  getCart,
  getGuestCartProducts,
  mergeCart,
  removeCartItem,
  removeCoupon,
  updateCartItem,
} from './cartApi';

const guestKey = (variantIds: readonly string[]) => ['guest-cart', [...variantIds].sort()] as const;

export type CartView = {
  /** `guest`: lines kept in this browser, amounts indicative. `server`: the customer's cart. */
  mode: 'guest' | 'server';
  isPending: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => void;
  lines: CartLineView[];
  /** Pieces, not lines. */
  itemCount: number;
  /** Server cart only. */
  totals: CartTotals | null;
  coupon: Cart['coupon'];
  warnings: Cart['warnings'];
  /** Guest cart only: sum of the lines that can be bought. */
  indicativeSubtotal: Money | null;
};

function serverLines(cart: Cart): CartLineView[] {
  return cart.items.map((item) => ({
    key: item.id,
    variantId: item.variantId,
    productSlug: item.productSlug,
    productName: item.productName,
    variantName: item.variantName,
    sku: item.sku,
    imageUrl: item.image?.thumbUrl ?? null,
    imageAlt: item.image?.altText ?? null,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    mrp: item.mrp,
    lineTotal: item.lineNet,
    promotionLabel: item.promotion?.label ?? null,
    maxPurchasable: item.availability.maxPurchasable,
    problems: item.issues.map((issue) => issue.code),
  }));
}

function guestLineViews(
  lines: readonly GuestLine[],
  products: readonly GuestCartProduct[] | undefined,
): CartLineView[] {
  return lines.map((line) => {
    const product = products?.find((p) =>
      p.matchedVariants?.some((v) => v.variantId === line.variantId),
    );
    const variant = product?.matchedVariants?.find((v) => v.variantId === line.variantId);
    if (product === undefined || variant === undefined) {
      // Still loading, or the catalogue no longer has this variant.
      return {
        key: line.variantId,
        variantId: line.variantId,
        productSlug: null,
        productName: products === undefined ? 'Loading…' : 'This item is no longer available',
        variantName: null,
        sku: null,
        imageUrl: null,
        imageAlt: null,
        quantity: line.quantity,
        unitPrice: null,
        mrp: null,
        lineTotal: null,
        promotionLabel: null,
        maxPurchasable: 0,
        problems: products === undefined ? [] : ['UNKNOWN'],
      };
    }
    const max = variant.availability.maxPurchasable;
    const problems: LineProblem[] = [];
    if (max <= 0) problems.push('OUT_OF_STOCK');
    else if (line.quantity > max) problems.push('QUANTITY_REDUCED');
    const quantity = max > 0 ? Math.min(line.quantity, max) : line.quantity;
    return {
      key: line.variantId,
      variantId: line.variantId,
      productSlug: product.slug,
      productName: product.name,
      variantName: variant.variantName,
      sku: variant.sku,
      imageUrl: product.primaryImage?.url ?? null,
      imageAlt: product.primaryImage?.altText ?? null,
      quantity,
      unitPrice: variant.unitPrice,
      mrp: variant.mrp,
      lineTotal: max > 0 ? multiplyMoney(variant.unitPrice, quantity) : null,
      promotionLabel: null,
      maxPurchasable: Math.max(max, 0),
      problems,
    };
  });
}

/**
 * The cart, whichever kind the visitor has (FRONTEND_STRUCTURE.md §9.4): the customer's server
 * cart when signed in, otherwise the lines kept in this browser with what the catalogue says
 * about them now. Components use this one shape and do not branch on the kind.
 */
export function useCart(): CartView {
  const signedIn = useSessionStore((state) => state.status === 'authenticated');
  const guestLines = useGuestLines();
  const variantIds = guestLines.map((line) => line.variantId);

  const server = useQuery({
    queryKey: qk.cart(),
    queryFn: ({ signal }) => getCart(signal),
    enabled: signedIn,
    // Prices and stock in a cart must be current (§9.2).
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
  const guest = useQuery({
    queryKey: guestKey(variantIds),
    queryFn: ({ signal }) => getGuestCartProducts(variantIds, signal),
    enabled: !signedIn && variantIds.length > 0,
    staleTime: STALE.priced,
    placeholderData: keepPreviousData,
  });

  if (signedIn) {
    const cart = server.data;
    return {
      mode: 'server',
      isPending: server.isPending,
      isError: server.isError,
      error: server.error,
      refetch: () => void server.refetch(),
      lines: cart === undefined ? [] : serverLines(cart),
      itemCount: cart?.itemCount ?? 0,
      totals: cart?.totals ?? null,
      coupon: cart?.coupon ?? null,
      warnings: cart?.warnings ?? [],
      indicativeSubtotal: null,
    };
  }

  const lines = guestLineViews(guestLines, guest.data);
  const buyable = lines.filter((line) => line.lineTotal !== null);
  return {
    mode: 'guest',
    isPending: variantIds.length > 0 && guest.isPending,
    isError: guest.isError,
    error: guest.error,
    refetch: () => void guest.refetch(),
    lines,
    itemCount: guestLines.reduce((sum, line) => sum + line.quantity, 0),
    totals: null,
    coupon: null,
    warnings: [],
    indicativeSubtotal:
      buyable.length === 0 ? null : sumMoney(buyable.map((line) => line.lineTotal)),
  };
}

const isSignedIn = (): boolean => useSessionStore.getState().status === 'authenticated';

/** Outcome of an "add to cart": how many pieces went in (a guest line may already be full). */
export type AddResult = { added: number };

/**
 * Changes to the cart. Each goes to the API for a signed-in customer (the answer is the new
 * cart, which replaces the cached one) and to the browser's storage for a guest.
 */
export function useCartActions() {
  const queryClient = useQueryClient();
  const store = (cart: Cart): void => {
    queryClient.setQueryData(qk.cart(), cart);
  };

  const add = useMutation({
    mutationFn: async (input: {
      variantId: string;
      quantity: number;
      max: number;
    }): Promise<AddResult> => {
      if (!isSignedIn()) {
        return { added: guestCart.add(input.variantId, input.quantity, input.max) };
      }
      store(await addCartItem(input.variantId, input.quantity));
      return { added: input.quantity };
    },
  });

  const setQuantity = useMutation({
    mutationFn: async (input: { key: string; quantity: number; max: number }): Promise<void> => {
      if (!isSignedIn()) guestCart.setQuantity(input.key, input.quantity, input.max);
      else store(await updateCartItem(input.key, input.quantity));
    },
  });

  const remove = useMutation({
    mutationFn: async (key: string): Promise<void> => {
      if (!isSignedIn()) guestCart.remove(key);
      else store(await removeCartItem(key));
    },
  });

  const coupon = useMutation({
    mutationFn: async (code: string | null): Promise<void> => {
      store(code === null ? await removeCoupon() : await applyCoupon(code));
    },
  });

  return { add, setQuantity, remove, coupon };
}

/**
 * Moves the guest lines into the customer's cart whenever a session exists and guest lines are
 * left — right after signing in, and also on a page load where the visitor was already signed
 * in. The local lines are cleared only after the API has taken them. Returns the undo.
 */
export function initCartSync(queryClient: QueryClient): () => void {
  let merging = false;
  const merge = async (): Promise<void> => {
    const lines = guestCart.lines();
    if (merging || lines.length === 0 || !isSignedIn()) return;
    merging = true;
    try {
      const cart = await mergeCart(lines);
      // A `GET /cart` that started before the merge must not overwrite its result.
      await queryClient.cancelQueries({ queryKey: qk.cart() });
      queryClient.setQueryData(qk.cart(), cart);
      guestCart.clear();
    } catch {
      // The lines stay in the browser and are offered again on the next sign-in or page load.
    } finally {
      merging = false;
    }
  };
  void merge();
  return useSessionStore.subscribe((state, previous) => {
    if (state.status === 'authenticated' && previous.status !== 'authenticated') void merge();
  });
}
