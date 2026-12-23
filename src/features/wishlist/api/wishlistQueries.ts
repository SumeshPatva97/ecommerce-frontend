import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { qk } from '@/lib/apiClient';
import { useSessionStore } from '@/stores/sessionStore';

import {
  addWishlistItem,
  getWishlist,
  moveWishlistItemToCart,
  removeWishlistItem,
} from './wishlistApi';

/** The customer's saved products. Not requested for an anonymous visitor. */
export function useWishlist() {
  const signedIn = useSessionStore((state) => state.status === 'authenticated');
  return useQuery({
    queryKey: qk.wishlist(),
    queryFn: ({ signal }) => getWishlist(signal),
    enabled: signedIn,
    staleTime: 60_000,
  });
}

export function useWishlistActions() {
  const queryClient = useQueryClient();
  const reload = () => queryClient.invalidateQueries({ queryKey: qk.wishlist() });

  const add = useMutation({ mutationFn: addWishlistItem, onSettled: reload });
  const remove = useMutation({ mutationFn: removeWishlistItem, onSettled: reload });
  const moveToCart = useMutation({
    mutationFn: moveWishlistItemToCart,
    onSuccess: (cart) => {
      queryClient.setQueryData(qk.cart(), cart);
    },
    onSettled: reload,
  });
  return { add, remove, moveToCart };
}
