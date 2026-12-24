import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useSessionStore } from '@/stores/sessionStore';

import { createReview, getMyReviews } from './reviewsApi';

/** Starts with `me`: the session code drops every such query when the customer signs out. */
const myReviewsKey = {
  all: () => ['me', 'reviews'] as const,
  page: (page: number) => ['me', 'reviews', page] as const,
};

/** The customer's own reviews, whatever their status. Not requested for an anonymous visitor. */
export function useMyReviews(page: number) {
  const signedIn = useSessionStore((state) => state.status === 'authenticated');
  return useQuery({
    queryKey: myReviewsKey.page(page),
    queryFn: ({ signal }) => getMyReviews(page, signal),
    enabled: signedIn,
    placeholderData: keepPreviousData,
  });
}

export function useCreateReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createReview,
    onSuccess: (created) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: myReviewsKey.all() }),
        // A review published at once changes the product's public list and its average.
        created.status === 'APPROVED'
          ? queryClient.invalidateQueries({ queryKey: ['products'] })
          : Promise.resolve(),
      ]),
  });
}
